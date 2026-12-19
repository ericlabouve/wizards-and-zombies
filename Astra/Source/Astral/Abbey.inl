// Vesper's coursed stone is registered to the world, not to the dimensions
// of each pillar. Adjacent blocks and both LODs therefore meet on the same
// seam. One draw group for each of the three fixed ivy profiles.
struct FAbbeyPaint {
    UMaterialInstanceDynamic* Ivy=nullptr;
    bool Setts=false,Portals=false,Horizon=false;
} AbbeyPaint;

void LoadAbbey(){
    if(FParse::Param(FCommandLine::Get(),TEXT("PlainAbbey")))return;
    auto* stone=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_AbbeyStone.M_AbbeyStone"));
    if(!stone)return;
    auto* backup=Portraits[4];Portraits[4]=Fin[0];
    Bank(TEXT("vesper"));
    Portraits[4]=backup;
    auto apply=[&](const TCHAR* name,UMaterialInterface* surface){
        if(!surface)return false;
        auto* batch=Batches.Find(FName(name));
        if(!batch)return false;
        batch->Component->SetMaterial(0,surface);
        if(batch->Distant)batch->Distant->SetMaterial(0,surface);
        return true;
    };
    auto dye=[&](const TCHAR* coat,const TCHAR* relief,float repeat,float paving)->UMaterialInstanceDynamic*{
        auto* albedo=LoadObject<UTexture2D>(nullptr,coat);
        auto* grain=LoadObject<UTexture2D>(nullptr,relief);
        if(!albedo||!grain)return nullptr;
        auto* inst=UMaterialInstanceDynamic::Create(stone,Root);
        inst->SetTextureParameterValue(TEXT("Dye"),albedo);
        inst->SetTextureParameterValue(TEXT("Grain"),grain);
        inst->SetScalarParameterValue(TEXT("Period"),repeat);
        inst->SetScalarParameterValue(TEXT("Paving"),paving);
        return inst;
    };
    auto* flags=dye(TEXT("/Game/AstralArt/AbbeyFlags.AbbeyFlags"),
                    TEXT("/Game/AstralArt/AbbeyFlagsN.AbbeyFlagsN"),4.47f,1.f);
    auto* block=dye(TEXT("/Game/AstralArt/AbbeyCut.AbbeyCut"),
                    TEXT("/Game/AstralArt/AbbeyCutN.AbbeyCutN"),1.85f,0.f);
    auto* brick=dye(TEXT("/Game/AstralArt/AbbeyBrick.AbbeyBrick"),
                    TEXT("/Game/AstralArt/AbbeyBrickN.AbbeyBrickN"),4.89f,0.f);
    AbbeyPaint.Setts=apply(TEXT("SBankEWSett"),flags);
    AbbeyPaint.Portals=apply(TEXT("EWGothic"),block)&&Batches.Contains(TEXT("EWGilt"));
    apply(TEXT("SBankEWArcade"),brick);
    apply(TEXT("SBankEWPier"),block);
    apply(TEXT("SBankEWSarc"),block);
    apply(TEXT("EWChoir"),brick);
    apply(TEXT("EWBelfry"),brick);
    AbbeyPaint.Horizon=apply(TEXT("EWVault0"),LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_AbbeyHorizon.M_AbbeyHorizon")));
    auto* leaves=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_GladeLeaves.M_GladeLeaves"));
    auto* atlas=LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/GladeFern.GladeFern"));
    if(!leaves||!atlas||!Batches.Contains(TEXT("EWParapet"))||!Batches.Contains(TEXT("EWPall"))||
        !Batches.Contains(TEXT("EWSwag")))return;
    AbbeyPaint.Ivy=UMaterialInstanceDynamic::Create(leaves,Root);
    AbbeyPaint.Ivy->SetTextureParameterValue(TEXT("Dye"),atlas);
    for(const TCHAR* name:{TEXT("EWParapet"),TEXT("EWPall"),TEXT("EWSwag")}){
        auto* batch=Batches.Find(FName(name));
        apply(name,AbbeyPaint.Ivy);
        batch->Component->SetEvaluateWorldPositionOffset(true);
        batch->Component->SetCastShadow(false);
    }
}

void AbbeyCourts(){
    if(CouchView()||!AbbeyPaint.Portals)return;
    if(AbbeyPaint.Ivy)
        AbbeyPaint.Ivy->SetScalarParameterValue(TEXT("Breeze"),ReduceMotion?0.f:Time*.694f);
    const auto& level=G.arena();
    // Fire breathing guardians already have a sculpted dragon portal.
    // Keep these archways standing after their portcullises sink.
    int lair=0;
    for(int i=1;i<level.roomCount;i++)
        if(level.seals[i].cost>level.seals[lair].cost)lair=i;
    for(int i=0;i<level.roomCount;i++){
        if(i==lair)continue;
        const auto& way=level.seals[i];
        for(int j=0;j<way.count;++j){
            const auto& h=way.holes[j];
            const V p{h.x,h.z};
            if(h.from==lair||WardenForeground(p,h.w*.5f))continue;
            const auto pt=Pos(p);
            const FRotator facing(0,h.vertical?90:0,0);
            const FVector size(1,h.w/5,1);
            Put("EWGothic",pt,facing,size);
            if((G.party[Seat].p-p).length()<(Fast?9.f:16.f)){
                Put("EWGilt",pt,facing,size);
                if(AbbeyPaint.Ivy)Put("EWSwag",pt,facing,size);
            }
        }
    }
}
