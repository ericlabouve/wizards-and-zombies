// The winter observatory lies beyond the Last Draw's playable rectangle.
// Redraw only scenery here. No visual decoration consumes simulation randoms,
// changes the duel boundary, or advances the clocks that drive the contest.
struct FSolsticeArt {
    UMaterialInstanceDynamic* Atmosphere=nullptr;
    UPointLightComponent* RearLamp=nullptr;
    bool Ready=false,Trees=false;
} Solstice;

void LoadSolstice(){
    if(FParse::Param(FCommandLine::Get(),TEXT("PlainSolstice")))return;
    Bank(TEXT("solstice"));
    for(const TCHAR* slot:{TEXT("SLShelf0"),TEXT("SLShelf1"),TEXT("SLMeridian"),TEXT("SLCrown"),
                          TEXT("SLDial"),TEXT("SLDots"),TEXT("SLTablet"),TEXT("SLSparks")})
        if(!Batches.Contains(FName(slot)))return;
    Solstice.Ready=true;
    const auto set=[&](const TCHAR* slot,UMaterialInterface* material){
        if(auto* layer=Batches.Find(FName(slot))){
            layer->Component->SetMaterial(0,material);
            if(layer->Distant)layer->Distant->SetMaterial(0,material);
        }
    };
    if(auto* skyMaterial=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_SolsticeSky.M_SolsticeSky"))){
        Solstice.Atmosphere=UMaterialInstanceDynamic::Create(skyMaterial,Root);
        set(TEXT("RNight"),Solstice.Atmosphere);
    }
    auto* frost=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_SolsticeStone.M_SolsticeStone"));
    if(!frost)return;
    set(TEXT("SLShelf0"),frost);
    set(TEXT("SLShelf1"),frost);
    set(TEXT("SLMeridian"),frost);
    auto* wall=UMaterialInstanceDynamic::Create(frost,Root);
    auto* dye=LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/AbbeyCut.AbbeyCut"));
    auto* grain=LoadObject<UTexture2D>(nullptr,TEXT("/Game/AstralArt/AbbeyCutN.AbbeyCutN"));
    if(dye&&grain){
        wall->SetTextureParameterValue(TEXT("Dye"),dye);
        wall->SetTextureParameterValue(TEXT("Grain"),grain);
    }
    wall->SetScalarParameterValue(TEXT("Vault"),1.f);
    set(TEXT("RBrick"),wall);
    set(TEXT("RColumn"),wall);
    set(TEXT("RArc"),wall);
}

// The same ridges surround the college. Summer in the memory, winter when
// the wizards return. Use RNight here and leave the meadow's RDay untouched.
void SolsticeSky(bool summer){
    if(!Solstice.Atmosphere){ReliquarySky(summer?0:2);return;}
    const float flow=ReduceMotion?0.f:Time;
    Solstice.Atmosphere->SetScalarParameterValue(TEXT("AgeS"),flow);
    Solstice.Atmosphere->SetScalarParameterValue(TEXT("Summer"),summer?1.f:0.f);
    Solstice.Atmosphere->SetScalarParameterValue(TEXT("Gain"),ReduceFlashes?.51f:1.f);
    Put("RNight",FVector::ZeroVector);
    if(!summer)Put("RStars",FVector::ZeroVector,FRotator(0,flow*.18f,0));
}
void WinterMeridian(bool beyond){
    SolsticeSky(false);
    Put("RSummit",FVector::ZeroVector);
    Put("ROrbits",FVector::ZeroVector);
    const float flow=ReduceMotion?0.f:Time;
    // Wind-cut slabs tilt down toward the sightline. Leave a window in
    // the north ridge between the snowy spurs for the observatory.
    FRandomStream dice(17231);
    for(int i=0;i<18;i++){
        const float yaw=20.f*i;
        const auto dir=Forward(yaw);
        const float radius=dice.FRandRange(15.65f,17.27f);
        float rise=dice.FRandRange(.451f,1.16f);
        if(i==0)rise=.22f;
        else if(i==1||i==17)rise*=.53f;
        const float turn=yaw+dice.FRandRange(-21.f,21.f);
        Put(i%2?"SLShelf1":"SLShelf0",Pos(dir*radius,-.29f),FRotator(0,turn,0),FVector(1.38,1.23,rise));
        // Beyond the rim, the tops of the pines break the line of rock.
        if(i==2||i==4||i==7||i==12||i==14||i==16){
            const float treeSize=.68f+.16f*FMath::Sin(float(i)*2.54f);
            const auto at=Pos(dir*(radius+1.1f),-.94f);
            if(Glade.Ready&&!Fast)GladeTree(at,turn,FVector(treeSize),1,false);
            else Put("RFir",at,FRotator(0,turn,0),FVector(treeSize));
        }
        if((i%3)==0&&i)ReliquaryFlame(dir*13.4f);
    }
    const V foot={0,-13.41f};
    const auto hub=Pos(foot,4.85f);
    Put("SLMeridian",Pos(foot));
    Put("SLCrown",hub);
    const auto roll=FRotator(0,0,flow*3.4f);
    Put("SLDial",hub,roll);
    Put("SLDots",hub,roll);
    Emit(beyond?"RHoney":"RAmethyst",hub,Rotary(0,flow*21),.56f);
    Emit("RArmillary",hub,Rotary(68,flow*7,flow*19),.66f);
    // Snow drifts with a tangential gust. Fade as a flake gets close to the
    // camera instead of punching a bright spark through the speaker's face.
    const auto lensPoint=Lens->GetActorLocation()*.01;
    const int count=Fast?21:68;
    for(int i=0;i<count;i++){
        const float h=9.4f-FMath::Fmod(flow*.56f+i*.423f,9.4f);
        const float x=dice.FRandRange(-15,15),z=dice.FRandRange(-15,15);
        const V p={x+.98f*FMath::Sin(h*.91f+z),z+.31f*FMath::Cos(h+x)};
        const auto at=Pos(p,h);
        const float fade=FMath::SmoothStep(1.1f,3.5f,float((at-lensPoint).Size()));
        if(fade>.03f)Emit("RJade",at,Rotary(h*61,h*35),(.008f+.008f*FMath::Frac(i*.61f))*fade);
    }
}

// A small amount of indirect light reaches the carved return walls of
// the western gallery and Pale Tribunal. Ramp in at the arches. Hide the
// lamp immediately on entering any other chapter or the main menu.
void SolsticeWallLight(bool inside){
    const auto hero=G.party[Seat].p;
    const bool tribunal=hero.x>0;
    const float weight=inside&&Solstice.Ready?
        FMath::SmoothStep(6.7f,11.7f,FMath::Abs(hero.x))*FMath::SmoothStep(2.f,8.f,hero.z):0.f;
    auto*& back=Solstice.RearLamp;
    if(weight<=.003f){
        if(back)back->SetVisibility(false);
        return;
    }
    if(!back){
        back=Component<UPointLightComponent>();
        back->SetCastShadows(false);
        back->SetAttenuationRadius(819);
    }
    back->SetVisibility(true);
    back->SetWorldLocation(Pos({tribunal?15.9f:-15.75f,20.42f},4.3f)*100);
    back->SetLightColor(tribunal?FLinearColor(.48f,.37f,1):FLinearColor(1,.554f,.258f));
    back->SetIntensity((tribunal?10900.f:12300.f)*weight);
}
void SolsticeWallPlate(){
    if(!Solstice.Ready)return;
    const auto panel=Pos({-15.75f,23.59f},3.63f);
    if(FVector::DistSquared(panel,Lens->GetActorLocation()*.01)>24*24)return;
    Put("SLTablet",panel,FRotator(0,180,0));
    Put("SLSparks",panel,FRotator(0,180,0));
}
