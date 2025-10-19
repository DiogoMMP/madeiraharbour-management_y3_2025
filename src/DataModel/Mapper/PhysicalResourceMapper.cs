using DataModel.Model;
using Domain.Model.PhysicalResource.Entities;

namespace DataModel.Mapper;

public class PhysicalResourceMapper
{
    public PhysicalResource? ToDomain(PhysicalResourceModel? physicalResource)
    {
        if (physicalResource == null) return null;

        var domain = new PhysicalResource();
        domain.Id = physicalResource.Id;

        return domain;
    }

    public PhysicalResourceModel? ToModel(PhysicalResource? domain)
    {
        if (domain == null) return null;

        return new PhysicalResourceModel { Id = domain.Id };
    }
}