using System.Diagnostics;
using DataModel.Model;
using DataModel.DTO;
using System.Linq;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.Qualification.Entities;
using Domain.Model.Dock.Entities;
using Domain.Model.Dock.ValueObjects;
using Domain.Model.StorageArea.Entities;
using Domain.Factories;

namespace DataModel.Mapper;

public class PhysicalResourceMapper
{
    private readonly IDockFactory _dockFactory;
    private readonly IStorageAreaFactory _storageAreaFactory;

    // Constructor injection so mapper matches DockMapper style and can materialize related domain objects
    public PhysicalResourceMapper(IDockFactory dockFactory, IStorageAreaFactory storageAreaFactory)
    {
        _dockFactory = dockFactory;
        _storageAreaFactory = storageAreaFactory;
    }

    // Map domain entity to DTO for API responses
    public PhysicalResourceDto ToDto(PhysicalResource d)
    {
        var oc = d.GetOperationalCapacity();
        var ocDto = new OperationalCapacityDto
        {
            CapacityKind = oc.Kind.ToString(),
            GenericValue = oc.GenericValue,
            ContainersPerHour = oc.ContainersPerHour,
            ContainersPerTrip = oc.ContainersPerTrip,
            AverageSpeedKmph = oc.AverageSpeedKmph
        };

        return new PhysicalResourceDto
        {
            Id = d.Id,
            PhysicalResourceId = d.GetPhysicalResourceId().Value,
            Description = d.GetDescription().Value,
            PhysicalResourceType = d.GetResourceType().ToString(),
            PhysicalResourceStatus = d.GetStatus().ToString(),
            SetupMinutes = d.GetSetupTime().Minutes,
            OperationalCapacity = ocDto,
            OperationalWindow = BuildOperationalWindowModel(d.GetOperationalWindow()),
            AssignedDockName = d.GetAssignedDock() != null ? d.GetAssignedDock()?.GetDockName().Value : null,
            // Return the business storage-area identifier (e.g. "SA12345") in the DTO when available.
            AssignedStorageAreaId = d.GetAssignedStorageArea()?.StorageId.Value,
            Qualifications = d.GetQualificationsList().Select(q => q.GetQualificationName()).Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s!).ToList(),
            CreatedAt = d.GetCreatedAt(),
            UpdatedAt = d.GetUpdatedAt()
        };
    }

    public IEnumerable<PhysicalResourceDto> ToDto(IEnumerable<PhysicalResource> domains)
    {
        // domains is expected to be non-null; map each element to a DTO
        return domains.Select(d => ToDto(d)).ToList();
    }

    public PhysicalResource? ToDomain(PhysicalResourceModel? physicalResource)
    {
        if (physicalResource == null) return null;

        // If we don't have a business identifier, return a minimal instance (legacy behavior)
        if (string.IsNullOrWhiteSpace(physicalResource.PhysicalResourceId))
        {
            var minimal = new PhysicalResource();
            minimal.Id = physicalResource.Id;
            return minimal;
        }

        // Build value objects
        PhysicalResourceId prId;
        try
        {
            prId = new PhysicalResourceId(physicalResource.PhysicalResourceId!);
        }
        catch (Exception)
        {
            // If code is invalid, fall back to minimal domain object
            var minimal = new PhysicalResource();
            minimal.Id = physicalResource.Id;
            return minimal;
        }

        var desc = !string.IsNullOrWhiteSpace(physicalResource.Description)
            ? new Description(physicalResource.Description!)
            : new Description("<no description>");

        // Resource type
        PhysicalResourceType resourceType = PhysicalResourceType.Other;
        if (physicalResource.ResourceType.HasValue)
        {
            try { resourceType = (PhysicalResourceType)physicalResource.ResourceType.Value; } catch (Exception) { resourceType = PhysicalResourceType.Other; }
        }

        // Setup time
        SetupTime setup = physicalResource.SetupSeconds.HasValue ? new SetupTime(physicalResource.SetupSeconds.Value) : new SetupTime(0);

        // Operational capacity
        OperationalCapacity opCap;
        if (physicalResource.CapacityKind.HasValue)
        {
            switch (physicalResource.CapacityKind.Value)
            {
                case 1: // Crane
                    opCap = physicalResource.ContainersPerHour.HasValue
                        ? OperationalCapacity.ForCrane(physicalResource.ContainersPerHour.Value)
                        : OperationalCapacity.ForGeneric(1);
                    break;
                case 2: // Truck
                    if (physicalResource.ContainersPerTrip.HasValue && physicalResource.AverageSpeedKmph.HasValue)
                        opCap = OperationalCapacity.ForTruck(physicalResource.ContainersPerTrip.Value, physicalResource.AverageSpeedKmph.Value);
                    else
                        opCap = OperationalCapacity.ForGeneric(1);
                    break;
                default:
                    opCap = physicalResource.GenericValue.HasValue ? OperationalCapacity.ForGeneric(physicalResource.GenericValue.Value) : OperationalCapacity.ForGeneric(1);
                    break;
            }
        }
        else
        {
            // No capacity info, default to generic 1
            opCap = OperationalCapacity.ForGeneric(1);
        }

        // Create domain entity using the value objects
        var domain = new PhysicalResource(prId, desc, opCap, resourceType, setup);
        domain.Id = physicalResource.Id;

        // Map timestamps if present
        try { domain.CreatedAt = physicalResource.CreatedAt; } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { domain.UpdatedAt = physicalResource.UpdatedAt; } catch (Exception ex) { Debug.WriteLine(ex.Message); }

        // Map status if present
        if (physicalResource.Status.HasValue)
        {
            try { domain.ChangeStatus((PhysicalResourceStatus)physicalResource.Status.Value); } catch (Exception) { /* ignore */ }
        }

        // Qualifications: map each QualificationDataModel to domain Qualification and assign
        if (physicalResource.Qualifications != null && physicalResource.Qualifications.Any())
        {
            var quals = new List<Qualification>();
            foreach (var q in physicalResource.Qualifications)
            {
                try
                {
                    var qual = new Qualification(q.QualificationId, q.QualificationName);
                    quals.Add(qual);
                }
                catch (Exception)
                {
                    // ignore malformed qualification records
                }
            }

            if (quals.Any()) domain.AssignQualifications(quals);
        }

        // OperationalWindow: parse model dictionary into domain and assign if present
        try
        {
            var opWindow = BuildOperationalWindow(physicalResource.OperationalWindow);
            if (opWindow != null)
            {
                domain.AssignOperationalWindow(opWindow);
            }
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
            // ignore failures here; higher layers may validate
        }

        // Populate assigned relationships from FK ids or names if present by creating minimal domain instances
        try
        {
            if (!string.IsNullOrWhiteSpace(physicalResource.AssignedDockName))
            {
                try
                {
                }
                catch (Exception ex) { Debug.WriteLine(ex.Message); }
            }
        }
        catch (Exception) { /* ignore if Dock cannot be materialized */ }

        try
        {
            if (physicalResource.AssignedStorageAreaId.HasValue)
            {
                try
                {
//                    var saObj = _storageAreaFactory.NewStorageArea(physicalresource.AssignedStorageAreaId.Val);
//                    domain.AssignStorageArea(saObj);
                }
                catch (Exception) { Debug.WriteLine("Failed to materialize StorageArea from AssignedStorageAreaId"); }
            }
        }
        catch (Exception) { /* ignore if StorageArea cannot be materialized */ }

        // Note: AssignedDock and AssignedStorageArea mapping require richer models (IDs only in this model)
        // These relationships can be populated later by repository if necessary.

        return domain;
    }

    public IEnumerable<PhysicalResource> ToDomain(IEnumerable<PhysicalResourceModel> models)
    {
        var list = new List<PhysicalResource>();
        foreach (var m in models)
        {
            var d = ToDomain(m);
            if (d != null) list.Add(d);
        }
        return list;
    }

    public PhysicalResourceModel? ToModel(PhysicalResource? domain, Func<string, QualificationDataModel?>? qualificationResolver = null)
    {
        if (domain == null) return null;

        var model = new PhysicalResourceModel { Id = domain.Id };

        // Map business identifier (PhysicalResourceId VO) to persistence field if available
        try
        {
            var vo = domain.GetPhysicalResourceId();
            model.PhysicalResourceId = vo.Value;
        }
        catch (Exception)
        {
            // Domain may be a partially filled instance; ignore if VO not present
        }

        // Map other simple fields
        try { model.Description = domain.GetDescription().Value; } catch (Exception) { /* ignore */ }

        try { model.ResourceType = (int)domain.GetResourceType(); } catch (Exception) { /* ignore */ }
        try { model.Status = (int)domain.GetStatus(); } catch (Exception) { /* ignore */ }
        try { model.SetupSeconds = domain.GetSetupTime().Seconds; } catch (Exception) { /* ignore */ }

        // Map timestamps from domain to persistence model (if available)
        try { model.CreatedAt = domain.GetCreatedAt(); } catch (Exception) { /* ignore */ }
        try { model.UpdatedAt = domain.GetUpdatedAt(); } catch (Exception) { /* ignore */ }

        // Operational capacity mapping
        try
        {
            var oc = domain.GetOperationalCapacity();
            model.CapacityKind = (int)oc.Kind;
            switch (oc.Kind)
            {
                case OperationalCapacity.CapacityKind.Crane:
                    model.ContainersPerHour = oc.ContainersPerHour;
                    break;
                case OperationalCapacity.CapacityKind.Truck:
                    model.ContainersPerTrip = oc.ContainersPerTrip;
                    model.AverageSpeedKmph = oc.AverageSpeedKmph;
                    break;
                default:
                    model.GenericValue = oc.GenericValue;
                    break;
            }
        }
        catch (Exception) { /* ignore */ }

        // Qualifications mapping: create or resolve QualificationDataModel for each domain Qualification
        try
        {
            var qlist = domain.GetQualificationsList();
            if (qlist.Any())
            {
                var mapped = new List<QualificationDataModel>();
                foreach (var q in qlist)
                {
                    var qid = q.GetQualificationId();
                    QualificationDataModel? dm = null;
                    if (!string.IsNullOrWhiteSpace(qid) && qualificationResolver != null)
                    {
                        try { dm = qualificationResolver(qid); } catch (Exception) { dm = null; }
                    }

                    if (dm != null)
                    {
                        // Use the resolved/tracked instance
                        mapped.Add(dm);
                    }
                    else
                    {
                        // Resolver couldn't find the qualification in the DbContext/DB.
                        // Strict behavior: throw so callers can return a clear error instead of silently skipping.
                        throw new InvalidOperationException($"Qualification '{qid}' does not exist");
                    }
                }

                if (mapped.Any()) model.Qualifications = mapped;
            }
        }
        catch (InvalidOperationException)
        {
            // Re-throw so callers (repository/service) can handle validation errors explicitly.
            throw;
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
            // For unexpected exceptions, do not fail mapping catastrophically here; let higher layers surface issues.
        }

        // Update: store assigned dock by name instead of numeric id
        var dock = domain.GetAssignedDock();
        model.AssignedDockName = dock?.GetDockName().Value;
        // Persist numeric DB id of assigned dock when domain has a resolved dock instance
        try { model.AssignedDockId = dock != null ? (long?)dock.Id : null; } catch (Exception) { model.AssignedDockId = null; }

        var sa = domain.GetAssignedStorageArea();
        model.AssignedStorageAreaId = sa?.Id;

        // Qualifications: override the list from domain, re-using resolved/tracked instances when possible
        try
        {
            var qlist = domain.GetQualificationsList();
            if (qlist.Any())
            {
                if (model.Qualifications == null) model.Qualifications = new List<QualificationDataModel>();

                var existingById = model.Qualifications
                    .Where(x => !string.IsNullOrWhiteSpace(x.QualificationId))
                    .ToDictionary(x => x.QualificationId, StringComparer.OrdinalIgnoreCase);

                var newList = new List<QualificationDataModel>();

                foreach (var q in qlist)
                {
                    var qid = q.GetQualificationId();
                    if (string.IsNullOrWhiteSpace(qid)) continue;

                    if (existingById.TryGetValue(qid, out var existingDm))
                    {
                        try
                        {
                            existingDm.QualificationName = q.GetQualificationName() ?? existingDm.QualificationName;
                            existingDm.QualificationId = qid;
                        }
                        catch (Exception) { /* ignore */ }

                        newList.Add(existingDm);
                    }
                    else
                    {
                        QualificationDataModel? dm = null;
                        if (qualificationResolver != null)
                        {
                            try { dm = qualificationResolver(qid); } catch (Exception) { dm = null; }
                        }

                        if (dm != null)
                        {
                            newList.Add(dm);
                        }
                        else
                        {
                            // Strict behavior: throw so callers can return a clear error instead of silently skipping.
                            throw new InvalidOperationException($"Qualification '{qid}' does not exist");
                        }
                    }
                }

                model.Qualifications = newList;
            }
            else
            {
                model.Qualifications = new List<QualificationDataModel>();
            }
        }
        catch (InvalidOperationException)
        {
            throw;
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
            // Ignore unexpected mapping exceptions here; higher layers will surface issues.
        }

        // OperationalWindow: convert domain to model dictionary representation
        try
        {
            model.OperationalWindow = BuildOperationalWindowModel(domain.GetOperationalWindow());
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
        }

        return model;
    }

    // Update an existing persistence model from a domain object without replacing the object instance.
    // Intentionally does NOT overwrite the business identifier (PhysicalResourceId) to prevent changing the code during updates.
    public void UpdateModel(PhysicalResourceModel model, PhysicalResource? domain, Func<string, QualificationDataModel?>? qualificationResolver = null)
    {
        if (domain == null) return;

        // Map other simple fields
        try { model.Description = domain.GetDescription().Value; } catch (Exception ex) { Debug.WriteLine(ex.Message); }

        try { model.ResourceType = (int)domain.GetResourceType(); } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { model.Status = (int)domain.GetStatus(); } catch (Exception ex) { Debug.WriteLine(ex.Message); }
        try { model.SetupSeconds = domain.GetSetupTime().Seconds; } catch (Exception ex) { Debug.WriteLine(ex.Message); }

        // Map timestamps from domain to persistence model (UpdatedAt only; CreatedAt should typically remain unchanged)
        try { model.UpdatedAt = domain.GetUpdatedAt(); } catch (Exception) { /* ignore */ }

        // Operational capacity mapping
        try
        {
            var oc = domain.GetOperationalCapacity();
            model.CapacityKind = (int)oc.Kind;
            switch (oc.Kind)
            {
                case OperationalCapacity.CapacityKind.Crane:
                    model.ContainersPerHour = oc.ContainersPerHour;
                    model.ContainersPerTrip = null;
                    model.AverageSpeedKmph = null;
                    model.GenericValue = null;
                    break;
                case OperationalCapacity.CapacityKind.Truck:
                    model.ContainersPerTrip = oc.ContainersPerTrip;
                    model.AverageSpeedKmph = oc.AverageSpeedKmph;
                    model.ContainersPerHour = null;
                    model.GenericValue = null;
                    break;
                default:
                    model.GenericValue = oc.GenericValue;
                    model.ContainersPerHour = null;
                    model.ContainersPerTrip = null;
                    model.AverageSpeedKmph = null;
                    break;
            }
        }
        catch (Exception) { /* ignore */ }

        // Assigned relationships
         try
         {
             var dock = domain.GetAssignedDock();
             if (dock != null)
             {
                 model.AssignedDockName = dock.GetDockName().Value;
                 model.AssignedDockId = dock.Id;
             }
             else
             {
                 model.AssignedDockName = null;
                 model.AssignedDockId = null;
             }
         }
         catch (Exception ex) { Debug.WriteLine(ex.Message); }

         try
         {
             var sa = domain.GetAssignedStorageArea();
             if (sa != null) model.AssignedStorageAreaId = sa.Id; else model.AssignedStorageAreaId = null;
         }
         catch (Exception ex) { Debug.WriteLine(ex.Message); }

        // Qualifications: update list by resolving or using existing entries; strict behavior for missing qualifications
        try
        {
            var qlist = domain.GetQualificationsList();
            if (qlist.Any())
            {
                if (model.Qualifications == null) model.Qualifications = new List<QualificationDataModel>();

                var existingById = model.Qualifications
                    .Where(x => !string.IsNullOrWhiteSpace(x.QualificationId))
                    .ToDictionary(x => x.QualificationId, StringComparer.OrdinalIgnoreCase);

                var newList = new List<QualificationDataModel>();

                foreach (var q in qlist)
                {
                    var qid = q.GetQualificationId();
                    if (string.IsNullOrWhiteSpace(qid)) continue;

                    if (existingById.TryGetValue(qid, out var existingDm))
                    {
                        try
                        {
                            existingDm.QualificationName = q.GetQualificationName() ?? existingDm.QualificationName;
                            existingDm.QualificationId = qid;
                        }
                        catch (Exception) { /* ignore */ }

                        newList.Add(existingDm);
                    }
                    else
                    {
                        QualificationDataModel? dm = null;
                        if (qualificationResolver != null)
                        {
                            try { dm = qualificationResolver(qid); } catch (Exception) { dm = null; }
                        }

                        if (dm != null)
                        {
                            newList.Add(dm);
                        }
                        else
                        {
                            // Strict behavior: throw so callers can return a clear error instead of silently skipping.
                            throw new InvalidOperationException($"Qualification '{qid}' does not exist");
                        }
                    }
                }

                model.Qualifications = newList;
            }
            else
            {
                model.Qualifications = new List<QualificationDataModel>();
            }
        }
        catch (InvalidOperationException)
        {
            throw;
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
            // Ignore unexpected mapping exceptions here; higher layers will surface issues.
        }

        // OperationalWindow mapping
        try
        {
            model.OperationalWindow = BuildOperationalWindowModel(domain.GetOperationalWindow());
        }
        catch (Exception ex)
        {
            Debug.WriteLine(ex.Message);
        }
    }

    // Public helper: parse a data-model dictionary into a domain OperationalWindow (reused by services)
    public OperationalWindow? BuildOperationalWindow(Dictionary<string, string>? opWindowModel)
    {
        if (opWindowModel == null || opWindowModel.Count == 0) return null;

        var dict = new Dictionary<DayOfWeek, List<TimeInterval>>();

        foreach (var kv in opWindowModel)
        {
            var dayKey = kv.Key?.Trim();
            if (string.IsNullOrWhiteSpace(dayKey)) continue;

            var value = kv.Value?.Trim() ?? string.Empty;

            var day = GetDayOfWeek(dayKey);

            if (string.IsNullOrWhiteSpace(value) || string.Equals(value, "n/a", StringComparison.OrdinalIgnoreCase))
            {
                dict[day] = new List<TimeInterval>();
                continue;
            }

            var intervalTokens = value.Split(new[] { ';', ',' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(t => t.Trim())
                .Where(t => !string.IsNullOrWhiteSpace(t));

            GetIntervals(intervalTokens, day, dict);
        }

        return OperationalWindow.Create(dict.ToDictionary(kv => kv.Key, kv => (IEnumerable<TimeInterval>)kv.Value));
    }

    // Public helper: convert domain OperationalWindow into the data-model dictionary representation
    public Dictionary<string, string> BuildOperationalWindowModel(OperationalWindow? opWindow)
    {
        var res = new Dictionary<string, string>();
        if (opWindow == null) return res;

        foreach (var kv in opWindow.Schedule)
        {
            var dayName = kv.Key.ToString();
            var intervals = kv.Value;
            if (intervals.Count == 0)
            {
                res[dayName] = "n/a";
            }
            else
            {
                var tokens = intervals.Select(iv => $"{iv.Start:hh\\:mm}-{iv.End:hh\\:mm}");
                res[dayName] = string.Join(";", tokens);
            }
        }

        return res;
    }

    /// <summary>
    /// Parse interval tokens for a specific day and add them to the dictionary.
    /// </summary>
    private static void GetIntervals(IEnumerable<string> intervalTokens, DayOfWeek day,
        Dictionary<DayOfWeek, List<TimeInterval>> dict)
    {
        var intervals = new List<TimeInterval>();

        foreach (var token in intervalTokens)
        {
            var cleaned = token.Replace("from", "", StringComparison.OrdinalIgnoreCase)
                .Replace("to", "-", StringComparison.OrdinalIgnoreCase)
                .Replace("–", "-")
                .Replace("—", "-")
                .Trim();

            var parts = cleaned.Split('-', StringSplitOptions.RemoveEmptyEntries)
                .Select(p => p.Trim()).ToArray();

            if (parts.Length != 2)
                throw new ArgumentException($"Invalid interval format in OperationalWindow for day {day}: '{token}'");

            var start = TimeInterval.ParseTime(parts[0]);
            var end = TimeInterval.ParseTime(parts[1]);

            var ti = TimeInterval.Create(start, end);
            intervals.Add(ti);
        }

        dict[day] = intervals;
    }

    /// <summary>
    /// Parse a day key string into a DayOfWeek enum value.
    /// </summary>
    private static DayOfWeek GetDayOfWeek(string dayKey)
    {
        if (!Enum.TryParse<DayOfWeek>(dayKey, ignoreCase: true, out var day))
        {
            var shortName = dayKey.Length >= 3 ? dayKey.Substring(0, 3) : dayKey;
            if (!Enum.TryParse(shortName, ignoreCase: true, out day))
            {
                if (int.TryParse(dayKey, out var numericDay) && Enum.IsDefined(typeof(DayOfWeek), numericDay))
                {
                    day = (DayOfWeek)numericDay;
                }
                else
                {
                    throw new ArgumentException($"Invalid day key in OperationalWindow: '{dayKey}'");
                }
            }
        }

        return day;
    }
}
