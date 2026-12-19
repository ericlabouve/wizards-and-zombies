// Casts carry only the accepted design. The sender waits for the same
// relay-authored tick and tier as every other player, including on replay.
TMap<uint64,TSharedPtr<FJsonObject>> PartyMagicQueue;
TMap<int,FLocalSpell> PartyMagicArt;
double PartyMagicWait=0;

bool PartyMagicCast(int Index,int Rank){
    if(!PartyPlaying||PartyReplay||PartyQueue.Num()>8||!PartySocket.IsValid()||!PartySocket->IsConnected()||
       !SoloGod||InSky()||InDraw()||!G.canInvoke(Seat)||!UnlockedSpell(Index)||Rank<0||Rank>9)return false;
    const auto& Entry=LocalSpells[Index];
    if(G.player(Seat).castMana<Entry.Tiers[Rank].mana){Notify(TEXT("Not enough mana"));return false;}
    FString Design;
    if(!Entry.Json.IsValid()||!Entry.Json->TryGetStringField(TEXT("design"),Design)||Design.IsEmpty()){
        Notify(TEXT("Refresh saved spells in the launcher"));return false;
    }
    auto Request=MakeShared<FJsonObject>();
    Request->SetStringField(TEXT("t"),TEXT("summon"));
    Request->SetNumberField(TEXT("run"),PartyRun);
    Request->SetNumberField(TEXT("limit"),10*(Rank+1));
    Request->SetStringField(TEXT("design"),Design);
    FString Encoded;
    FJsonSerializer::Serialize(Request,TJsonWriterFactory<TCHAR,TCondensedJsonPrintPolicy<TCHAR>>::Create(&Encoded));
    if(FTCHARToUTF8(*Encoded).Length()>65536){Notify(TEXT("Spell too large for a party"));return false;}
    PartySocket->Send(Encoded);
    return true;
}

const FLocalSpell* PartyMagicAt(int SlotId)const{
    if(SlotId<0||SlotId>=Sim::CastSlots||G.calls[SlotId].code<Sim::FirstCreation)return nullptr;
    return PartyMagicArt.Find(G.creations[SlotId].program.art);
}
static uint64 PartyMagicKey(uint32 Tick,int Caster){return (uint64(Tick)<<2)|uint64(Caster);}
void PartyMagicMessage(const TSharedPtr<FJsonObject>& Msg){
    int Run=0,Caster=-1;
    uint32 Tick=0;
    if(!PartyPlaying||PartyComplete||!Msg->TryGetNumberField(TEXT("run"),Run)||Run!=PartyRun)return;
    if(!Msg->TryGetNumberField(TEXT("tick"),Tick)||Tick<=PartyFrame||Tick-PartyFrame>300||
       !Msg->TryGetNumberField(TEXT("seat"),Caster)||Caster<0||Caster>=PartyCount||
       PartyMagicQueue.Num()>=128||PartyMagicQueue.Contains(PartyMagicKey(Tick,Caster)))
        return PartyFail(TEXT("Invalid party spell order"));
    PartyMagicQueue.Add(PartyMagicKey(Tick,Caster),Msg);
}

bool PartyMagicStep(TArray<uint8>& Bytes,uint32 Tick){
    const int Mask=FAstraWire::MagicMask(G,Bytes.GetData(),Bytes.Num(),Tick);
    if(Mask<0){PartyFail(TEXT("Invalid party input"));return false;}
    if(!Mask)return true;
    // Text and binary are pumped separately by Unreal. Wait for every
    // marked seat before consuming even one. A missing record must not
    // leave an unconsumed frame hiding a silent socket indefinitely.
    for(int i=0;i<PartyCount;i++)if((Mask&(1<<i))&&!PartyMagicQueue.Contains(PartyMagicKey(Tick,i))){
        const double Now=FPlatformTime::Seconds();
        if(!PartyMagicWait)PartyMagicWait=Now;
        if(Now-PartyMagicWait>1.75)PartyFail(TEXT("Incomplete party spell"));
        return false;
    }
    PartyMagicWait=0;

    TSet<int> Active;
    for(int i=0;i<Sim::CastSlots;i++)if(G.calls[i].code>=Sim::FirstCreation)Active.Add(G.creations[i].program.art);
    for(const auto& Lost:G.lostGuardians)if(Lost.call.code)Active.Add(Lost.runtime.program.art);
    for(auto It=PartyMagicArt.CreateIterator();It;++It)if(!Active.Contains(It.Key()))It.RemoveCurrent();

    for(int i=0;i<PartyCount;i++)if(Mask&(1<<i)){
        Bytes[11+i*10]=255;
        auto Msg=PartyMagicQueue.FindAndRemoveChecked(PartyMagicKey(Tick,i));
        // A ground input may arrive just as a cinematic or chapter starts.
        if(InSky()||InDraw()||!G.canInvoke(i))continue;
        const TSharedPtr<FJsonObject>* Tier=nullptr;
        int Serial=0;
        FLocalSpell Entry;
        // ReadLocalTier uses staging[0] as scratch. Never leave it modified,
        // even when the casting wizard is a different seat.
        const auto Saved=G.staging[0];
        const bool Valid=Msg->TryGetNumberField(TEXT("serial"),Serial)&&Serial>0&&
            Msg->TryGetObjectField(TEXT("tier"),Tier)&&Tier&&Tier->IsValid()&&
            Msg->HasTypedField<EJson::Object>(TEXT("art"))&&ReadLocalTier(**Tier,i,9,Entry);
        G.staging[0]=Saved;
        if(!Valid){PartyFail(TEXT("Invalid party spell"));return false;}
        const auto& Tape=Entry.Tiers[9];
        if(!FAstraWire::Summon(G,i,Tape,Serial)){
            if(i==Seat)Notify(TEXT("Spell unavailable"));
            continue;
        }
        const int Rank=Tape.mana/10-1;
        Entry.Scales[Rank]=Entry.Scales[9];Entry.Tempos[Rank]=Entry.Tempos[9];
        Entry.Json=MoveTemp(Msg);
        PartyMagicArt.Add(Serial,MoveTemp(Entry));
        if(PartyQueue.Num()<=8)SoundStage.Cue(TEXT("spearl"),i==Seat?.53f:.28f);
    }
    return true;
}
