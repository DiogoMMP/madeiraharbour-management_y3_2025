using System;
using System.Collections.Generic;
using System.Linq;
using DataModel.Model;
using Domain.Model.PhysicalResource.Entities;
using Domain.Model.PhysicalResource.ValueObjects;
using Domain.Model.Shared;
using Domain.Model.Qualification.Entities;

namespace DataModel.Mapper;

public class PhysicalResourceMapper
{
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
        catch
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
            try { resourceType = (PhysicalResourceType)physicalResource.ResourceType.Value; } catch { resourceType = PhysicalResourceType.Other; }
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

        // Map status if present
        if (physicalResource.Status.HasValue)
        {
            try { domain.ChangeStatus((PhysicalResourceStatus)physicalResource.Status.Value); } catch { /* ignore */ }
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
                catch
                {
                    // ignore malformed qualification records
                }
            }

            if (quals.Any()) domain.AssignQualifications(quals);
        }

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

    public PhysicalResourceModel? ToModel(PhysicalResource? domain)
    {
        if (domain == null) return null;

        var model = new PhysicalResourceModel { Id = domain.Id };

        // Map business identifier (PhysicalResourceId VO) to persistence field if available
        try
        {
            var vo = domain.GetPhysicalResourceId();
            if (vo != null)
            {
                model.PhysicalResourceId = vo.Value;
            }
        }
        catch
        {
            // Domain may be a partially filled instance; ignore if VO not present
        }

        // Map other simple fields
        try { model.Description = domain.GetDescription()?.Value; } catch { }

        try { model.ResourceType = (int)domain.GetResourceType(); } catch { }
        try { model.Status = (int)domain.GetStatus(); } catch { }
        try { model.SetupSeconds = domain.GetSetupTime().Seconds; } catch { }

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
        catch { }

        // Qualifications mapping: create QualificationDataModel for each domain Qualification
        try
        {
            var qlist = domain.GetQualificationsList();
            if (qlist != null && qlist.Any())
            {
                model.Qualifications = qlist.Select(q => new QualificationDataModel(q)).ToList();
            }
        }
        catch { }

        return model;
    }

    /// <summary>
    /// Update an existing data-model instance from a domain object. Does not change the business identifier (PhysicalResourceCode).
    /// </summary>
    public bool UpdateModel(PhysicalResourceModel? model, PhysicalResource? domain)
    {
        if (model == null || domain == null) return false;

        // Do not overwrite PhysicalResourceCode here to prevent accidental identifier changes.
        // The caller (repository/service) should handle identifier-change rules.

        // Map numeric Id
        model.Id = domain.Id;

        // Map the simple fields
        try { model.Description = domain.GetDescription()?.Value; } catch { }
        try { model.ResourceType = (int)domain.GetResourceType(); } catch { }
        try { model.Status = (int)domain.GetStatus(); } catch { }
        try { model.SetupSeconds = domain.GetSetupTime().Seconds; } catch { }

        // Operational capacity mapping
        try
        {
            var oc = domain.GetOperationalCapacity();
            model.CapacityKind = (int)oc.Kind;
            model.GenericValue = null;
            model.ContainersPerHour = null;
            model.ContainersPerTrip = null;
            model.AverageSpeedKmph = null;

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
        catch { }

        // Assigned relationships (we store the FK IDs if domain exposes them via assigned entities)
        try
        {
            var dock = domain.GetAssignedDock();
            model.AssignedDockId = dock != null ? dock.Id : null;
        }
        catch { model.AssignedDockId = null; }

        try
        {
            var sa = domain.GetAssignedStorageArea();
            model.AssignedStorageAreaId = sa != null ? sa.Id : null;
        }
        catch { model.AssignedStorageAreaId = null; }

        // Qualifications: override the list from domain
        try
        {
            var qlist = domain.GetQualificationsList();
            if (qlist != null)
            {
                model.Qualifications = qlist.Select(q => new QualificationDataModel(q)).ToList();
            }
            else
            {
                model.Qualifications = new List<QualificationDataModel>();
            }
        }
        catch { }

        return true;
    }
}