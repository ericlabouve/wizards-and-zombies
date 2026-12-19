// Explicit packaged loopback exercise with generated test libraries only.
// Never change the simulation directly, including during reconnection.
bool PartyMagicTrial=false;
int PartyTrialSent=0,PartyTrialDrawn=0;
void PartyMagicTrialStart(){
    PartyMagicTrial=PartyURL.StartsWith(TEXT("ws://127.0.0.1:"))&&
        (Preview==TEXT("alice")||Preview==TEXT("ben"))&&FParse::Param(FCommandLine::Get(),TEXT("PartyMagicProbe"));
    if(!PartyMagicTrial)return;
    PartyTrialSent=PartyTrialDrawn=0;
    SoloGod=true;
    const FString Path=FPlatformMisc::GetEnvironmentVariable(TEXT("NIGHTWARD_LOCAL_SPELLS"));
    if(!Path.Contains(TEXT("/astra-party-magic-"))||!LoadLocalSpells()||LocalSpells.Num()!=(Preview==TEXT("alice")?2:1))
        return PartyFail(TEXT("Party probe requires a synthetic library"));
    for(int n=0;n<LocalSpells.Num();n++)if(LocalSpells[n].Id!=FString::Printf(TEXT("qa-party-%s-%d"),*Preview,n))
        return PartyFail(TEXT("Unexpected party probe fixture"));
}
void PartyMagicTrialStep(){
    if(PartyFrame==150)UE_LOG(LogTemp,Display,TEXT("ASTRA SPELL PROBE | sent %d | rendered %d"),PartyTrialSent,PartyTrialDrawn);
    if(PartyQueue.Num()>8||PartyTrialSent>=LocalSpells.Num())return;
    if(PartyFrame<(Preview==TEXT("ben")?16u:PartyTrialSent?72u:40u))return;
    BuildWheel();
    const int Desired=10+PartyTrialSent;
    if(!WheelSpells.Contains(Desired))return PartyFail(TEXT("Party spell missing from wheel"));
    EquipWheel(Desired);
    CloseWheel();
    if(LocalIndex!=PartyTrialSent||!CastLocalSpell())return PartyFail(TEXT("Party test spell was not sent"));
    ++PartyTrialSent;
}
