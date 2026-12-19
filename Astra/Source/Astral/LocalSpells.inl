// Solo expedition only. The launcher exports an owner's approved creations
// as numeric, level-resolved tapes. Never interpret script or load URLs.
struct FLocalSpell {
    FString Id,Name,Model,Effort;
    bool Notice=false;
    FString Roles[10];
    float Damage[10]{},Radius[10]{};
    TSharedPtr<FJsonObject> Json;
    Sim::Program Tiers[10]{};
    float Scales[10]{},Tempos[10]{};
};
TArray<FLocalSpell> LocalSpells;
int LocalIndex=0,LimitTier=9;
bool LocalSolo()const{return !G.online&&!PartyActive()&&G.localPlayers==1&&Seat==0;}
int LocalTier()const{return FMath::Clamp((G.godLevel(0)-1)/2,0,LimitTier);}
static bool LocalNumber(const TSharedPtr<FJsonValue>& Value,double& Out){
    return Value.IsValid()&&Value->Type==EJson::Number&&Value->TryGetNumber(Out)&&FMath::IsFinite(Out)&&Out>=-100000&&Out<=100000;
}
bool ReadLocalTier(const FJsonObject& Source,int Index,int Rank,FLocalSpell& Entry){
    auto Number=[&](const TCHAR* Key){
        double VNum=0;
        const auto* Raw=Source.Values.Find(Key);
        return Raw&&LocalNumber(*Raw,VNum)?VNum:-1.;
    };
    const auto Whole=[&](const TCHAR* Key){
        const double VNum=Number(Key);
        return VNum==int(VNum)?int(VNum):-1;
    };
    const int Mana=Whole(TEXT("mana"));
    const TArray<TSharedPtr<FJsonValue>>* Steps=nullptr;
    if(Mana>10*(Rank+1)||!Source.TryGetArrayField(TEXT("steps"),Steps)||
       !Steps->Num()||Steps->Num()>Sim::MaxSteps||
       !G.beginCreation(0,Sim::FirstCreation+Index,Number(TEXT("duration")),Index,
                        Whole(TEXT("health")),Mana,Whole(TEXT("members"))))return false;
    for(const auto& Step:*Steps){
        const TArray<TSharedPtr<FJsonValue>>* Cells=nullptr;
        if(!Step.IsValid()||!Step->TryGetArray(Cells)||Cells->Num()!=5)return false;
        double D[5];
        for(int I=0;I<5;I++)if(!LocalNumber((*Cells)[I],D[I]))return false;
        if(int(D[0])!=D[0]||!G.creationStep(0,int(D[0]),D[1],D[2],D[3],D[4]))return false;
    }
    Entry.Tiers[Rank]=G.staging[0];
    Entry.Damage[Rank]=FMath::Max(0.f,float(Number(TEXT("damage"))));
    Entry.Radius[Rank]=FMath::Max(0.f,float(Number(TEXT("radius"))));
    TArray<FString> categories;
    if(Source.TryGetStringArrayField(TEXT("categories"),categories)&&categories.Num()<=8)
        Entry.Roles[Rank]=FString::Join(categories,TEXT(" / ")).Left(80);
    Entry.Scales[Rank]=FMath::Clamp(float(Number(TEXT("scale"))),.05f,12.f);
    Entry.Tempos[Rank]=FMath::Clamp(float(Number(TEXT("tempo"))),.05f,50.f);
    return true;
}
bool LoadLocalSpells(){
    if(!LocalSolo())return false;
    // Keep indexes stable while older casts are retained in secondary slots.
    for(const auto& Call:G.calls)if(Call.code>=Sim::FirstCreation)return false;
    const FString Previous=LocalSpells.IsValidIndex(LocalIndex)?LocalSpells[LocalIndex].Id:FString();
    LocalIndex=0;LocalSpells.Reset();
    const FString Path=FPlatformMisc::GetEnvironmentVariable(TEXT("NIGHTWARD_LOCAL_SPELLS"));
    if(Path.IsEmpty()||FPaths::IsRelative(Path)||!Path.EndsWith(TEXT(".json")))return false;
    const int64 Size=IFileManager::Get().FileSize(*Path);
    FString Data;
    TSharedPtr<FJsonObject> Library;
    const TArray<TSharedPtr<FJsonValue>>* Entries=nullptr;
    int Version=0;
    if(Size<1||Size>32*1024*1024||!FFileHelper::LoadFileToString(Data,*Path)||
       !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Data),Library)||!Library.IsValid()||
       !Library->TryGetNumberField(TEXT("version"),Version)||Version!=1||
       !Library->TryGetArrayField(TEXT("spells"),Entries))return false;
    const auto Saved=G.staging[0];
    for(const auto& Item:*Entries){
        if(LocalSpells.Num()>Sim::LastCreation-Sim::FirstCreation)break;
        const TSharedPtr<FJsonObject>* Record=nullptr;
        const TArray<TSharedPtr<FJsonValue>>* Levels=nullptr;
        FLocalSpell Entry;
        if(!Item.IsValid()||!Item->TryGetObject(Record)||!Record->IsValid()||
           !(*Record)->TryGetStringField(TEXT("id"),Entry.Id)||Entry.Id.IsEmpty()||Entry.Id.Len()>256||
           !(*Record)->TryGetStringField(TEXT("name"),Entry.Name)||Entry.Name.TrimStartAndEnd().IsEmpty()||
           !(*Record)->TryGetArrayField(TEXT("tiers"),Levels)||Levels->Num()!=10||
           LocalSpells.ContainsByPredicate([&](const FLocalSpell& E){return E.Id==Entry.Id;}))continue;
        Entry.Name=Entry.Name.Left(96).Replace(TEXT("\n"),TEXT(" ")).Replace(TEXT("\r"),TEXT(" "));
        (*Record)->TryGetBoolField(TEXT("notice"),Entry.Notice);
        (*Record)->TryGetStringField(TEXT("model"),Entry.Model);
        (*Record)->TryGetStringField(TEXT("effort"),Entry.Effort);
        Entry.Json=*Record;
        int Rank=0;
        for(;Rank<10;Rank++){
            const TSharedPtr<FJsonObject>* Level=nullptr;
            if(!(*Levels)[Rank].IsValid()||!(*Levels)[Rank]->TryGetObject(Level)||!Level->IsValid()||
               !ReadLocalTier(**Level,LocalSpells.Num(),Rank,Entry))break;
        }
        if(Rank!=10)continue;
        if(Entry.Id==Previous)LocalIndex=LocalSpells.Num();
        LocalSpells.Add(MoveTemp(Entry));
    }
    G.staging[0]=Saved;
    if(Test)UE_LOG(LogTemp,Display,TEXT("ASTRA LOCAL spells loaded %d of %d"),LocalSpells.Num(),Entries->Num());
    return !LocalSpells.IsEmpty();
}
FString LocalSpellLabel()const{
    if(!LocalSolo())return TEXT("Solo only");
    if(!LocalSpells.IsValidIndex(LocalIndex))return TEXT("No saved spells");
    const auto& SpellData=LocalSpells[LocalIndex];
    return FString::Printf(TEXT("%s  ·  %d mana"),*SpellData.Name,SpellData.Tiers[LocalTier()].mana);
}
void CycleLocalSpell(int Direction){
    if(LocalSolo()&&!LocalSpells.IsEmpty())
        LocalIndex=(LocalIndex+LocalSpells.Num()+(Direction>0?1:-1))%LocalSpells.Num();
    Notify(LocalSpellLabel());
}
bool CastLocalSpell(){
    if(!LocalSolo()||!LocalSpells.IsValidIndex(LocalIndex)){Notify(LocalSpellLabel());return false;}
    if(!G.canInvoke(0))return false;
    const auto& Tape=LocalSpells[LocalIndex].Tiers[InGallery()?GalleryRank:LocalTier()];
    if(G.player(0).castMana<Tape.mana){Notify(TEXT("Not enough mana"));return false;}
    G.staging[0]=Tape;
    G.invoke(0,Tape.id);
    const bool Success=G.staging[0].id==0;
    G.staging[0]={};
    if(!Success){Notify(TEXT("Spell unavailable"));return false;}
    G.participate(0);
    G.party[0].casting=.31f;
    SoundStage.Cue(TEXT("spearl"),.53f);
    if(Test)UE_LOG(LogTemp,Display,TEXT("ASTRA LOCAL cast slot %d mana %d steps %d"),LocalIndex,Tape.mana,Tape.count);
    return true;
}
const FLocalSpell* LocalSpellAt(int SlotId)const{
    if(SlotId<0||SlotId>=Sim::CastSlots||!LocalSolo()||G.calls[SlotId].code<Sim::FirstCreation)return nullptr;
    const int Index=G.creations[SlotId].program.art;
    return LocalSpells.IsValidIndex(Index)?&LocalSpells[Index]:nullptr;
}
TSharedPtr<FJsonObject> LocalSpellArt(int SlotId)const{
    const auto* Data=LocalSpellAt(SlotId);return Data?Data->Json:nullptr;
}
float LocalSpellScale(int SlotId)const{
    const auto* Data=LocalSpellAt(SlotId);
    return Data?Data->Scales[FMath::Clamp(G.creations[SlotId].program.mana/10-1,0,9)]:1.f;
}
float LocalSpellTempo(int SlotId)const{
    const auto* Data=LocalSpellAt(SlotId);
    return Data?Data->Tempos[FMath::Clamp(G.creations[SlotId].program.mana/10-1,0,9)]:1.f;
}
