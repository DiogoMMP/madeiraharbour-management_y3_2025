using DataModel.Model;
using Domain.Factories;
using Domain.Model.Qualification.Entities;

namespace DataModel.Mapper;




public class QualificationMapper
{
    private readonly IQualificationFactory _qualificationFactory;

    // Constructor injecting the qualification factory.
    public QualificationMapper(IQualificationFactory qualificationFactory)
    {
        _qualificationFactory = qualificationFactory;
    }

    // Maps a QualificationDataModel to a Qualification domain entity.
    public Qualification ToDomain(QualificationDataModel qualDM)
    {
        // Factory expects id and name; if QualificationId is empty, pass string.Empty
        Qualification qualDomain = _qualificationFactory.NewQualification(qualDM.QualificationId ?? string.Empty, qualDM.QualificationName ?? string.Empty);

        qualDomain.Id = qualDM.Id;

        return qualDomain;
    }

    // Maps a collection of QualificationDataModel to a collection of Qualification domain entities.
    public IEnumerable<Qualification> ToDomain(IEnumerable<QualificationDataModel> qualsDataModel)
    {

        List<Qualification> qualsDomain = new List<Qualification>();

        foreach (QualificationDataModel qualDataModel in qualsDataModel)
        {
            Qualification qualDomain = ToDomain(qualDataModel);

            qualsDomain.Add(qualDomain);
        }

        return qualsDomain.AsEnumerable();
    }

    // Maps a Qualification domain entity to a QualificationDataModel.
    public QualificationDataModel ToDataModel(Qualification qual)
    {
        QualificationDataModel qualDataModel = new QualificationDataModel(qual);

        return qualDataModel;
    }

    // Updates an existing QualificationDataModel with data from a Qualification domain entity.
    public bool UpdateDataModel(QualificationDataModel qualificationDataModel, Qualification qualificationDomain)
    {
        qualificationDataModel.QualificationName = qualificationDomain.GetQualificationName();
        qualificationDataModel.QualificationId = qualificationDomain.GetQualificationName();
        return true;
    }

}