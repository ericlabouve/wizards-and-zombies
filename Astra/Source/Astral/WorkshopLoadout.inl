// Each Mac keeps learned IDs and an equipped ID per player. Names come from
// the current relay roster, never a seat number or a previous party draft.
// A loadout is a preference, not an account or a source of owner privileges.
FString LearnedProfile;
TArray<FString> LearnedIds;
FString LoadoutProfile()const{
    if(!PartyActive())return TEXT("Nightward.Spells.Local");
    if(Seat<0||Seat>=4||PartyNames[Seat].IsEmpty())return FString();
    const FString Name=PartyNames[Seat].TrimStartAndEnd().ToLower();
    const FTCHARToUTF8 Utf8(*Name);
    return TEXT("Nightward.Spells.Party.")+BytesToHex(reinterpret_cast<const uint8*>(Utf8.Get()),Utf8.Length());
}
void ReadLearned(const FString& Profile){
    LearnedProfile=Profile;LearnedIds.Reset();
    if(Profile.IsEmpty()||!PartyActive())return;
    TArray<FString> Encoded;
    GConfig->GetArray(*Profile,TEXT("Learned"),Encoded,GGameUserSettingsIni);
    for(const auto& Value:Encoded){
        FString Id;
        if(FBase64::Decode(Value,Id)&&!Id.IsEmpty())LearnedIds.AddUnique(Id);
    }
}
bool UnlockedSpell(int Index)const{
    if(!LocalSpells.IsValidIndex(Index))return false;
    if(QA()||InGallery()||!PartyActive())return true;
    return !LearnedProfile.IsEmpty()&&LearnedProfile==LoadoutProfile()&&LearnedIds.Contains(LocalSpells[Index].Id);
}
void RestoreEquipped(){
    if(QA())return;
    const FString Profile=LoadoutProfile();
    ReadLearned(Profile);
    FString SavedId,Value;
    if(!Profile.IsEmpty()&&GConfig->GetString(*Profile,TEXT("Equipped"),Value,GGameUserSettingsIni))
        FBase64::Decode(Value,SavedId);
    // Resolve by stable ID after a refresh, including edits or removals.
    LocalIndex=INDEX_NONE;
    for(int I=0;I<LocalSpells.Num();I++){
        if(!UnlockedSpell(I))continue;
        if(LocalIndex==INDEX_NONE)LocalIndex=I;
        if(LocalSpells[I].Id.Equals(SavedId,ESearchCase::CaseSensitive)){LocalIndex=I;break;}
    }
}
void SaveEquipped(){
    if(QA()||!UnlockedSpell(LocalIndex))return;
    const FString Profile=LoadoutProfile();
    if(Profile.IsEmpty())return;
    GConfig->SetString(*Profile,TEXT("Equipped"),*FBase64::Encode(LocalSpells[LocalIndex].Id),GGameUserSettingsIni);
    GConfig->Flush(false,GGameUserSettingsIni);
}
void UnlockSpell(int Index){
    if(!LocalSpells.IsValidIndex(Index))return;
    if(!QA()&&PartyActive()){
        const FString Profile=LoadoutProfile();
        if(Profile.IsEmpty())return;
        if(Profile!=LearnedProfile)ReadLearned(Profile);
        const FString& Id=LocalSpells[Index].Id;
        if(!LearnedIds.Contains(Id)){
            LearnedIds.Add(Id);
            TArray<FString> Encoded;
            for(const auto& Known:LearnedIds)Encoded.Add(FBase64::Encode(Known));
            GConfig->SetArray(*Profile,TEXT("Learned"),Encoded,GGameUserSettingsIni);
        }
    }
    LocalIndex=Index;
    SaveEquipped();
}
