// Mesh pool used by the original Unreal client.
struct FSchoolPart
{
    FMesh* Mesh;
    uint32 Hue;
};
TArray<FSchoolPart> SchoolParts[3];
int SchoolUsed[3]={};

void TrimSchools()
{
    for(int I=0;I<3;++I)
    {
        auto& Parts=SchoolParts[I];
        while(Parts.Num()>SchoolUsed[I])
        {
            FMesh* Part=Parts.Pop(EAllowShrinking::No).Mesh;
            Part->SetVisibility(false);
            Spare[I].Add(Part);
        }
        SchoolUsed[I]=0;
    }
}

void SchoolPart(EShape Shape,uint32 Hue,FVector P,FVector Axis,float Width,float Height)
{
    const int Index=int(Shape);
    if(Width<.001f || Height<.001f || SchoolUsed[0]+SchoolUsed[1]+SchoolUsed[2]>=176)return;
    const int At=SchoolUsed[Index]++;
    auto& Parts=SchoolParts[Index];
    if(At==Parts.Num())
    {
        auto& Pool=Spare[Index];
        const auto& Geo=Shape==EShape::Ring?RingShape:Shape==EShape::Beam?BeamShape:ShardShape;
        auto* Part=Pool.IsEmpty()?MeshAt(Geo,P):Pool.Pop(EAllowShrinking::No);
        Part->SetVisibility(true);
        Parts.Add(FSchoolPart{Part,0});
    }
    auto& Part=Parts[At];
    if(Part.Hue!=Hue)
    {
        Part.Mesh->SetMaterial(0,Paint(Hue));
        Part.Hue=Hue;
    }
    const auto Turn=Axis.IsNearlyZero()?FQuat::Identity:FQuat::FindBetweenNormals(Up,Axis.GetSafeNormal());
    Part.Mesh->SetWorldTransform(FTransform(Turn,P,FVector(Width,Width,Height)));
}
