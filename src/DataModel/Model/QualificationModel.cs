using Domain.Model.Qualification.Entities;

namespace DataModel.Model;

public class QualificationDataModel
{
    public long Id { get; set; }

    public string QualificationId { get; set; }
    public string QualificationName { get; set; }

    public QualificationDataModel() { }
    public QualificationDataModel(Qualification qualification)
    {
        Id = qualification.Id;
        QualificationId = qualification.GetQualificationId();
        QualificationName = qualification.GetQualificationName();
    }
}


