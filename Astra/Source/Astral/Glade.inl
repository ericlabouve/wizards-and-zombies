// Optional detail layer. Older cooks without M_GladeLeaves continue to
// use solid Blender crowns, textured boles and hinged leaf sprays.
struct FGladeArt {
    UMaterialInstanceDynamic* Leaves[3]{};
    bool Ready=false;
} Glade;
void LoadGlade(){
    if(Glade.Ready)return;
    auto* leaf=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_GladeLeaves.M_GladeLeaves"));
    auto* bark=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_Portrait.M_Portrait"));
    if(!leaf||!bark)return;
    UTexture2D* atlas[]={
        LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/GladeOak.GladeOak")),
        LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/GladePine.GladePine")),
        LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/GladeFern.GladeFern"))};
    UTexture2D* dye[]={
        FImageUtils::ImportFileAsTexture2D(DataDir()/TEXT("woodland-bark-01.jpg")),
        FImageUtils::ImportFileAsTexture2D(DataDir()/TEXT("woodland-bark-02.jpg"))};
    if(!atlas[0]||!atlas[1]||!atlas[2]||!dye[0]||!dye[1])return;
    auto* backup=Portraits[4];Portraits[4]=Fin[0];
    Bank(TEXT("glade"));
    Portraits[4]=backup;
    for(const TCHAR* name:{TEXT("EWIsland0"),TEXT("EWIsland1"),TEXT("EWLeaves0"),TEXT("EWLeaves1"),TEXT("EWIvy")})
        if(!Batches.Contains(FName(name)))return;
    for(int i=0;i<3;i++){
        auto* foliage=UMaterialInstanceDynamic::Create(leaf,Root);
        foliage->SetTextureParameterValue(TEXT("Dye"),atlas[i]);
        const FName key(i==2?TEXT("EWIvy"):i?TEXT("EWLeaves1"):TEXT("EWLeaves0"));
        auto* crown=Batches.FindChecked(key).Component;
        crown->SetMaterial(0,foliage);
        crown->SetEvaluateWorldPositionOffset(true);
        Glade.Leaves[i]=foliage;
        if(i==2)break;
        auto* branch=UMaterialInstanceDynamic::Create(bark,Root);
        branch->SetTextureParameterValue(TEXT("Dye"),dye[i]);
        if(auto* detail=LoadObject<UTexture2D>(nullptr,TEXT("/Game/Rime/Sleet.Sleet")))
            branch->SetTextureParameterValue(TEXT("Grain"),detail);
        Batches.FindChecked(FName(i?TEXT("EWIsland1"):TEXT("EWIsland0"))).Component->SetMaterial(0,branch);
    }
    Glade.Ready=true;
}
void GladeBreeze(){
    if(!Glade.Ready)return;
    const float t=ReduceMotion?0.f:Time*.913f;
    for(int i=0;i<3;i++)
        Glade.Leaves[i]->SetScalarParameterValue(TEXT("Breeze"),ReduceMotion?0.f:t+i*1.93f);
}
void GladeTree(FVector at,float angle,FVector size,int variant,bool ferns){
    const FRotator heading(0,angle,0);
    Put(variant?"EWIsland1":"EWIsland0",at,heading,size);
    Put(variant?"EWLeaves1":"EWLeaves0",at,heading,size);
    if(ferns)Put("EWIvy",at,heading,size);
}
