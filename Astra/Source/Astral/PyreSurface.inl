// Clips against the actual summit plug. The molten pool lives below the
// rim only once it has been torn out. No mesh here changes walkable space.
struct FPyrePaint {
    UMaterialInstanceDynamic* SkyDome=nullptr;
    UMaterialInstanceDynamic* Land=nullptr;
    UMaterialInstanceDynamic* Fall=nullptr;
    UMaterialInstanceDynamic* Pool=nullptr;
} PyrePaint;

void LoadPyre(){
    if(FParse::Param(FCommandLine::Get(),TEXT("PlainPyre")))return;
    auto* land=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_PyreLand.M_PyreLand"));
    auto* fall=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_PyreFall.M_PyreFall"));
    auto* pool=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_PyrePool.M_PyrePool"));
    if(!land||!fall||!pool)return;
    auto* backup=Portraits[4];Portraits[4]=Fin[0];
    Bank(TEXT("pyre"));
    Portraits[4]=backup;
    for(const TCHAR* name:{TEXT("SFloorEWBasalt"),TEXT("SFloorEWPlug"),TEXT("EWCascade"),TEXT("EWBoil"),TEXT("EWPipes")})
        if(!Batches.Contains(FName(name)))return;
    PyrePaint.Land=UMaterialInstanceDynamic::Create(land,Root);
    PyrePaint.Fall=UMaterialInstanceDynamic::Create(fall,Root);
    PyrePaint.Pool=UMaterialInstanceDynamic::Create(pool,Root);
    auto bind=[&](const TCHAR* name,UMaterialInterface* material,bool shadow){
        auto* batch=Batches.Find(FName(name));
        if(!batch)return;
        batch->Component->SetMaterial(0,material);
        if(batch->Distant)batch->Distant->SetMaterial(0,material);
        if(!shadow)batch->Component->SetCastShadow(false);
    };
    bind(TEXT("SFloorEWBasalt"),PyrePaint.Land,false);
    bind(TEXT("SFloorEWPlug"),PyrePaint.Land,false);
    bind(TEXT("EWCascade"),PyrePaint.Fall,false);
    bind(TEXT("EWBoil"),PyrePaint.Pool,false);
    if(!FParse::Param(FCommandLine::Get(),TEXT("PlainSky"))&&Batches.Contains(FName(TEXT("EWVault1")))){
        if(auto* skyMat=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_PyreSky.M_PyreSky"))){
            PyrePaint.SkyDome=UMaterialInstanceDynamic::Create(skyMat,Root);
            bind(TEXT("EWVault1"),PyrePaint.SkyDome,false);
        }
    }
    auto* stone=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_AbbeyStone.M_AbbeyStone"));
    auto* rock=LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/PyreRock.PyreRock"));
    auto* grain=LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/PyreRockN.PyreRockN"));
    if(!stone||!rock||!grain)return;
    auto* cliff=UMaterialInstanceDynamic::Create(stone,Root);
    cliff->SetTextureParameterValue(TEXT("Dye"),rock);
    cliff->SetTextureParameterValue(TEXT("Grain"),grain);
    cliff->SetScalarParameterValue(TEXT("Period"),3.91f);
    for(const TCHAR* name:{TEXT("SBankEWDyke"),TEXT("SBankEWButte"),TEXT("SBankEWSpire0"),
                          TEXT("SBankEWSpire1"),TEXT("SBankEWCrater"),TEXT("EWRim"),TEXT("EWPipes")})
        bind(name,cliff,true);
}

void PyreSurfaces(){
    const auto& d=G.dragon;
    const bool open=G.craterOpen;
    const bool distant=CouchView();
    if(!distant){
        Put("EWPipes",FVector(0,0,.075));
        Put("EWCascade",FVector(0,0,.075));
    }
    const float heat=d.state==11?FMath::SmoothStep(.14f,.987f,d.phase):
        d.state==12?1.f-FMath::SmoothStep(.38f,.89f,d.phase):open?.15f:0.f;
    for(auto* dye:{PyrePaint.Land,PyrePaint.Fall,PyrePaint.Pool,PyrePaint.SkyDome}){
        if(!dye)continue;
        if((dye==PyrePaint.Pool&&!open)||(dye==PyrePaint.Fall&&distant))continue;
        dye->SetScalarParameterValue(TEXT("PyreAge"),ReduceMotion?0.f:Time);
        dye->SetScalarParameterValue(TEXT("Heat"),heat);
        dye->SetScalarParameterValue(TEXT("Gain"),ReduceFlashes?.48f:1.f);
    }
}
