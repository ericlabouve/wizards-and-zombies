// Included by FExpedition. One mono procedural stream keeps a fixed, bounded
// queue ahead of the mixer. Game state drives the score, never vice versa.
struct FSoundTake {
    const uint8* Data=nullptr;
    int32 Count=0, Index=0;
    bool Loop=false;
    float Gain=1;
    float Read(){
        if(!Count || Index>=Count)return 0;
        int16 Value;
        FMemory::Memcpy(&Value,Data+Index*2,2);
        if(++Index==Count&&Loop)Index=0;
        return float(Value)*Gain;
    }
    bool Live()const{return Index<Count;}
};
// The alternating drum figure always advances, including when inaudible.
// Re-align on every downbeat of the main loop so rounding a beat to PCM
// samples can never accumulate. Voice and effects ducking stay downstream.
struct FScorePair {
    FSoundTake Theme,Drums;
    float Drive=0;
    float Read(){
        const float Bed=Theme.Read();
        if(!Drums.Count)return Bed;
        const float Hit=Drums.Read();
        if(!Theme.Index)Drums.Index=0;
        return Bed*(1.f-.115f*Drive)+Hit*Drive;
    }
};
struct FSoundStage {
    static constexpr int32 Rate=24000;
    UAudioComponent* Player=nullptr;
    USoundWaveProcedural* Stream=nullptr;
    TArray<uint8> Samples;
    TMap<FString,FSoundTake> Clips;
    FScorePair Song,Out;
    FSoundTake Line,Effects[14]{};
    FString ScoreKey,Spoken;
    int32 Fade=0;
    float ScoreGain=0,EffectsGain=0;
    bool Tried=false,Suspended=false,LastMenu=true,LastTransition=false;
    int LastPearls=0,LastRings=0;
    float LastTide=-100,Steps=0,GameAge=0;

    bool Load(const FString& File){
        if(!FFileHelper::LoadFileToArray(Samples,*File)||Samples.Num()<12)return false;
        FMemoryReader Input(Samples);
        uint32 Id=0,Hz=0,N=0;
        Input<<Id<<Hz<<N;
        if(Id!=0x31445541 || Hz!=Rate || !N || N>256)return false;
        for(uint32 i=0;i<N;i++){
            if(Input.Tell()+36>Input.TotalSize())return false;
            char Key[33]={};
            uint32 Length=0;
            Input.Serialize(Key,32);
            Input<<Length;
            int64 Start=Input.Tell(),End=Start+2LL*(int64(Length)+(Length&1));
            if(Key[31]||!Length||End>Input.TotalSize())return false;
            FSoundTake Cue;
            Cue.Data=Samples.GetData()+Start;
            Cue.Count=int32(Length);
            Clips.Add(FString(UTF8_TO_TCHAR(Key)),Cue);
            Input.Seek(End);
        }
        return int32(N)==Clips.Num() && Input.Tell()==Input.TotalSize();
    }
    void Cue(const TCHAR* Key,float Gain){
        const FSoundTake* Item=Clips.Find(Key);
        if(!Item)return;
        FSoundTake* Free=nullptr;
        for(auto& Voice:Effects){
            if(Voice.Data==Item->Data && Voice.Live() && Voice.Index<Rate/12){
                Voice.Gain=FMath::Max(Gain,Voice.Gain);
                return;
            }
            if(!Free&&!Voice.Live())Free=&Voice;
        }
        if(!Free){
            for(auto& Voice:Effects)if(Voice.Gain<Gain&&(!Free||Voice.Gain<Free->Gain))Free=&Voice;
        }
        if(Free){*Free=*Item;Free->Gain=Gain;}
    }
    void StartMusic(const FString& Key,bool Loop){
        if(Key==ScoreKey)return;
        Out=Song;
        Fade=6000;
        ScoreKey=Key;
        Song={};
        Song.Theme=Clips.FindRef(Key);
        Song.Theme.Loop=Loop;
        if(Loop){
            Song.Drums=Clips.FindRef(FString(TEXT("pulse"))+Key);
            Song.Drums.Loop=true;
        }
    }
    void Speak(const FString& Key,int Echo){
        if(Key==Spoken)return;
        Spoken=Key;
        Line={};
        if(!Key.IsEmpty()){
            if(Echo)Line=Clips.FindRef(TEXT("v1")+Key);
            if(!Line.Count)Line=Clips.FindRef(TEXT("v0")+Key);
        }
    }
    void Mix(float Level,float Pressure){
        constexpr int SamplesQueued=3072;
        const int Count=SamplesQueued-Stream->GetAvailableAudioByteCount()/2;
        if(Count<=0)return;
        int16 PCM[SamplesQueued];
        for(int i=0;i<Count;i++){
            // Ramp up over a stroke, decay across a longer phrase.
            Song.Drive+=(Pressure-Song.Drive)*(Pressure>Song.Drive?.00016f:.000034f);
            float Music=Song.Read();
            if(Fade){
                const float Weight=float(Fade--)/6000.f;
                // Approximate constant-power fade between unrelated movements.
                const float In=1.f-Weight;
                Music=Music*In*(1.f+.76f*Weight)+Out.Read()*Weight*(1.f+.76f*In);
            }
            const bool Speaking=Line.Live();
            ScoreGain+=.00094f*(Level*(Speaking?.39f:1.f)-ScoreGain);
            EffectsGain+=.0012f*((Speaking?.43f:1.f)-EffectsGain);
            float Total=0;
            for(auto& Voice:Effects)if(Voice.Live())Total+=Voice.Read();
            Total=Music*ScoreGain+Line.Read()*.96f+Total*EffectsGain;
            // Soft knee on simultaneous spell, boss and horde transients.
            float Mag=FMath::Abs(Total);
            if(Mag>24000.f){
                const float Excess=Mag-24000.f;
                Total=(Total<0?-1.f:1.f)*(24000.f+8700.f*Excess/(8700.f+Excess));
            }
            PCM[i]=int16(Total);
        }
        Stream->QueueAudio(reinterpret_cast<const uint8*>(PCM),Count*2);
    }
} SoundStage;

// Consume exactly once after each simulation tick, before a second fixed step
// clears the event queue. The mixer coalesces clustered horde hits.
void SoundEvents(){
    auto& S=SoundStage;
    if(!S.Stream||Menu||Paused)return;
    static constexpr const TCHAR* Cast[]={
        TEXT("scast0"),TEXT("scast1"),TEXT("scast2"),TEXT("scast3")
    };
    for(int i=0;i<G.eventCount;i++){
        const auto& E=G.events[i];
        const bool Local=E.who==Seat;
        const float Distance=(E.a-G.party[Seat].p).length();
        const float Gain=1.f/(1.f+.17f*Distance);
        switch(E.type){
        case Night::Release:
            if(E.who>=0&&E.who<4)S.Cue(Cast[G.party[E.who].type&3],Local?.57f:.36f*Gain);
            break;
        case Night::Pulse: case Night::Strike:
            S.Cue(TEXT("sburst"),Gain*.38f);break;
        case Night::DragonInhale: S.Cue(TEXT("sbreath"),.56f);break;
        case Night::DragonBreath: case Night::DragonClaw:
            S.Cue(TEXT("sburst"),.66f);break;
        case Night::DragonWake: case Night::DragonSlain: case Night::DragonFled:
            S.Cue(TEXT("stoll"),.55f);break;
        case Night::LevelUp: S.Cue(TEXT("slevel"),Local?.53f:.22f);break;
        case Night::Round: S.Cue(TEXT("swave"),.52f);break;
        case Night::Opened: S.Cue(TEXT("sdoor"),.49f);break;
        case Night::Learned: case Night::Purchase: case Night::Offering: S.Cue(TEXT("skey"),.42f);break;
        case Night::Rescue: S.Cue(TEXT("sheal"),.42f);break;
        case Night::Hit: S.Cue(TEXT("shurt"),Local?.74f:Gain*.22f);break;
        case Night::JumpTakeoff: S.Cue(TEXT("sjump"),Local?.36f:Gain*.16f);break;
        case Night::Fall: S.Cue(TEXT("sfall"),Gain*.28f);break;
        case Night::Impact: case Night::DragonHit: case Night::SeedShot:
            S.Cue(TEXT("shit"),Gain*.28f);break;
        case Night::SaltBreak: S.Cue(TEXT("scrack"),.56f*Gain);break;
        default: break;
        }
    }
}

void Sound(float dt,const FString& DialogueKey){
    auto& S=SoundStage;
    if(!S.Tried){
        S.Tried=true;
        if(!S.Load(DataDir()/TEXT("Tide.pcm"))){
            UE_LOG(LogTemp,Warning,TEXT("Astra score unavailable. Run node Astra/Art/audio.mjs"));
            return;
        }
        S.Player=NewObject<UAudioComponent>(Root);
        Root->AddInstanceComponent(S.Player);
        S.Player->bAutoActivate=false;
        S.Player->bAutoDestroy=false;
        S.Player->bAllowSpatialization=false;
        S.Player->bIsUISound=true;
        S.Stream=NewObject<USoundWaveProcedural>(S.Player);
        S.Stream->SetSampleRate(FSoundStage::Rate);
        S.Stream->NumChannels=1;
        S.Stream->Duration=INDEFINITELY_LOOPING_DURATION;
        S.Player->SetSound(S.Stream);
        S.Player->RegisterComponent();
        UE_LOG(LogTemp,Display,TEXT("ASTRA score | %d clips at 24000 Hz"),S.Clips.Num());
    }
    if(!S.Stream)return;
    if(S.Suspended!=Paused){S.Player->SetPaused(Paused);S.Suspended=Paused;}
    if(Paused)return;
    const bool Crossing=!Menu && G.descending();
    if(S.LastMenu!=Menu||G.age<S.GameAge){
        S.LastMenu=Menu;S.LastPearls=0;S.LastRings=0;S.LastTide=-100.f;
        S.LastTransition=false;S.Steps=0.f;S.Spoken.Empty();
        S.Line={};
        for(auto& FX:S.Effects)FX={};
    }
    S.GameAge=G.age;
    if(!Menu&&!G.won&&!G.over){
        if(Crossing&&!S.LastTransition)S.Cue(TEXT("srift"),.52f);
        if(!Crossing&&G.orrery.serial){
            if(G.orrery.time>=-1.35f && S.LastTide< -1.35f)S.Cue(TEXT("stide"),.51f);
            S.LastTide=G.orrery.time;
            if((G.orrery.fired&~S.LastRings)!=0)S.Cue(TEXT("sheal"),.58f);
            S.LastRings=G.orrery.fired;
        }
        if((G.nacre.mask&~S.LastPearls)!=0)S.Cue(TEXT("spearl"),.54f);
        S.LastPearls=G.nacre.mask;
        if(!Crossing&&!G.courtScene()&&!G.soaring(Seat)&&G.party[Seat].hp>0&&G.player(Seat).jumpHeight<.01f){
            S.Steps-=dt;
            if(G.party[Seat].moving>.03f&&S.Steps<=0){
                S.Cue(TEXT("sstep"),.076f);S.Steps=.316f;
            }
        }
    }
    S.LastTransition=Crossing;
    const int Echo=G.crossing.revolutions?1:0;
    const int Stage=G.dragon.round;
    const int Phase=G.dragon.state;
    const bool InCourt=Stage>=1&&Stage<=6&&Phase>=2&&Phase<=6;
    const bool Release=Stage>=1&&Stage<=6&&(Phase==7||Phase==9);
    if(Menu)S.StartMusic(TEXT("shore00"),true);
    else if(G.won)S.StartMusic(TEXT("noon"),true);
    else if(Crossing)
        S.StartMusic(FString::Printf(TEXT("film%d"),G.crossing.destination),false);
    else if(InCourt)S.StartMusic(FString::Printf(TEXT("court%d%d"),Echo,Stage),true);
    else if(Release)S.StartMusic(FString::Printf(TEXT("clear%d%d"),Echo,Stage),false);
    else if(G.soaring(Seat))S.StartMusic(TEXT("flight"),false);
    else S.StartMusic(FString::Printf(TEXT("shore%d%d"),Echo,G.crossing.depth),true);
    S.Speak(Menu?FString():DialogueKey,Echo);
    float Pressure=0.f;
    if(!Menu&&!G.over&&!G.won&&!Crossing&&!Release){
        if(InCourt){
            const float Life=G.dragon.hp/FMath::Max(1.f,G.dragon.maxHp);
            Pressure=Phase==2?.12f:FMath::Clamp(.31f+1.f-Life,0.f,1.f);
        }else if(!G.whaleScene()&&!G.soaring(Seat)){
            // A local danger signal rather than a change to simulation state.
            // The ink and glass encounters sustain the percussion across dives.
            if(G.newt.slot||G.ink.slot)Pressure=.78f;
            for(const auto& Enemy:G.dead){
                if(Enemy.hp<=0||Enemy.entrySlot||Enemy.pact)continue;
                const V Delta=Enemy.p-G.party[Seat].p;
                const float Range2=Delta.dot(Delta);
                if(Range2<64.f)Pressure+=.29f*(1.f-Range2/64.f);
                if(Pressure>=1.f){Pressure=1.f;break;}
            }
        }
    }
    S.Mix(Menu?.51f:G.over?.19f:Crossing&&G.crossing.destination<4?.49f:.57f,Pressure);
    if(!S.Player->IsPlaying())S.Player->Play();
}
