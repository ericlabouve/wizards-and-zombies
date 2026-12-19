// Included by FExpedition. Unreal requests one mono block at a time. Long
// game frames do not stall playback, and the mixer never reads gameplay state.
#include "RealmCodec.inl"
struct FSoundTake {
    const uint8* Data=nullptr;
    int32 Count=0, Index=0;
    bool Loop=false;
    float Gain=1;
    int8 Lane=-1; // -1 for uncompressed mono PCM
    FRealmCodec Codec;
    void Rewind(){Index=0;Codec={};}
    float Read(){
        if(!Count || Index>=Count)return 0;
        int16 Value;
        if(Lane<0)FMemory::Memcpy(&Value,Data+Index*2,2);
        else Value=int16(Codec.Read((Data[Index]>>Lane)&15));
        if(++Index==Count&&Loop)Rewind();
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
        if(!Theme.Index)Drums.Rewind();
        return Bed*(1.f-.115f*Drive)+Hit*Drive;
    }
};
struct FSoundStage {
    static constexpr int32 Rate=24000;
    // One continuously phased instrument for the local wizard. Smooth both
    // level and pitch across simulation ticks and irregular network batches.
    // Drawing winds up a chord. The final fifth locks at the cap and a
    // descending resonant thump follows the actual release event.
    struct FChargeVoice {
        float Pitch=0,Chord=0,Tremolo=0,Thump=0;
        float Tone=147,Level=0,TargetTone=147,TargetLevel=0,Overtone=1.5f;
        float Boom=0,Chime=0;
        bool Full=false;
        void Draw(int wizard,float fraction,float strength){
            static constexpr float roots[]={220.f,110.f,164.81f,130.81f};
            static constexpr float ratios[]={2.5f,1.5f,2.f,1.2f};
            Overtone=ratios[wizard&3];
            if(strength>0)TargetTone=roots[wizard&3]*(1.f+fraction);
            const bool cap=fraction>=.9999f;
            if(cap&&!Full)Chime=1;
            Full=cap;
            TargetLevel=(cap?960.f:1500.f)*strength;
        }
        float Read(){
            if(TargetLevel==0&&Level<.01f&&Boom<.0001f&&Chime<.0001f)return 0;
            constexpr float step=2.f*PI/Rate;
            const auto advance=[](float& phase,float amount){
                phase+=amount;
                if(phase>2.f*PI)phase-=2.f*PI;
            };
            Level+=(TargetLevel-Level)*.002f;
            Tone+=(TargetTone-Tone)*.0014f;
            advance(Pitch,Tone*step);
            advance(Chord,Tone*Overtone*step);
            advance(Tremolo,step*(Full?1.4f:Tone*.013f));
            advance(Thump,step*(58.f+149.f*Boom*Boom));
            const float bed=FMath::Sin(Pitch)+.42f*FMath::Sin(Chord)+.21f*FMath::Sin(Pitch*3);
            const float ping=1650.f*FMath::Sin(Pitch*4)*(1-Chime)*Chime*4;
            const float value=bed*Level*(.81f+.19f*FMath::Sin(Tremolo))+ping+4600.f*Boom*FMath::Sin(Thump);
            Boom*=.99955f;
            Chime*=.99938f;
            return value;
        }
    } ChargeVoice;
    UAudioComponent* Player=nullptr;
    USoundWaveProcedural* Stream=nullptr;
    TArray<uint8> Samples,RealmSamples;
    TMap<FString,FSoundTake> Clips;
    // These hold read cursors into the same bank, never extra PCM copies.
    FScorePair Song,Out,Next,Tail;
    FSoundTake Line,RetiringLine,Effects[14]{},Room,RoomOut;
    static constexpr int32 SpeechFade=Rate/80;
    int32 FadeVoice=0;
    FCriticalSection Transport;
    float MixLevel=0,PressureTarget=0,PerilTarget=0;
    FString ScoreKey,Spoken,RoomKey;
    float RoomGain=0,OldRoomGain=0;
    int32 RoomFade=0;
    bool RealmsAvailable=false,RealmsTried=false;
    static constexpr int32 TrackSamples=180*Rate,LongFade=4*Rate,SceneFade=Rate/4;
    int32 Played=0,Fade=0,FadeLength=SceneFade;
    float TailWeight=0;
    float ScoreGain=0,EffectsGain=0;
    bool Tried=false,Suspended=false,LastMenu=true,LastTransition=false;
    int LastPearls=0,LastRings=0;
    bool WhaleCalling=false;
    float RevealTime=-1;
    bool Gliding=false;
    float LiftTone=0;
    float Steps=0,GameAge=0;

    bool Load(const FString& File,bool extension=false){
        auto& raw=extension?RealmSamples:Samples;
        if(!FFileHelper::LoadFileToArray(raw,*File)||raw.Num()<12)return false;
        TMap<FString,FSoundTake> loaded;
        FMemoryReader Input(raw);
        uint32 Id=0,Hz=0,N=0;
        Input<<Id<<Hz<<N;
        if(Id!=(extension?0x32445541u:0x31445541u) || Hz!=Rate || !N || N>256)return false;
        for(uint32 i=0;i<N;i++){
            if(Input.Tell()+36>Input.TotalSize())return false;
            char Key[33]={};
            uint32 Length=0;
            Input.Serialize(Key,32);
            Input<<Length;
            const bool packed=extension&&(Length&0x80000000u);
            Length&=0x7fffffffu;
            const int64 Start=Input.Tell(),End=Start+((int64(Length)*(packed?1:2)+3)&~3LL);
            if(Key[31]||!Length||End>Input.TotalSize())return false;
            const FString name(UTF8_TO_TCHAR(Key));
            if(Clips.Contains(name)||loaded.Contains(name))return false;
            FSoundTake take;
            take.Data=raw.GetData()+Start;
            take.Count=int32(Length);
            if(packed)take.Lane=0;
            loaded.Add(name,take);
            Input.Seek(End);
        }
        if(int32(N)!=loaded.Num()||Input.Tell()!=Input.TotalSize())return false;
        Clips.Append(MoveTemp(loaded));
        return true;
    }
    void Cue(const TCHAR* Key,float Gain){
        FScopeLock guard(&Transport);
        CueLocked(Key,Gain);
    }
    void CueLocked(const TCHAR* Key,float Gain){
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
    FScorePair Arrangement(const FString& Key,bool Loop){
        FScorePair Pair;
        Pair.Theme=Clips.FindRef(Key);
        Pair.Theme.Loop=Loop;
        if(Loop){
            if(Pair.Theme.Lane==0){Pair.Drums=Pair.Theme;Pair.Drums.Lane=4;}
            else Pair.Drums=Clips.FindRef(FString(TEXT("pulse"))+Key);
            Pair.Drums.Loop=true;
        }
        return Pair;
    }
    void StartMusic(const FString& Key,bool Loop,const FString& Alternate={}){
        if(Key==ScoreKey)return;
        // A boss or cinematic cue can interrupt a slow crossfade. Carry both
        // outgoing layers at their current gains for the short scene cut.
        TailWeight=FadeLength==LongFade?float(Fade)/FadeLength:0.f;
        if(TailWeight>0)Tail=Out;
        Out=Song;
        Fade=FadeLength=SceneFade;
        Played=0;
        ScoreKey=Key;
        Song=Arrangement(Key,Loop);
        Next=Loop&&!Alternate.IsEmpty()?Arrangement(Alternate,true):FScorePair{};
    }
    static float Blend(float In,float Previous,float Weight){
        // Approximate constant-power fade between unrelated movements.
        const float W=1.f-Weight;
        return In*W*(1.f+.76f*Weight)+Previous*Weight*(1.f+.76f*W);
    }
    float ReadScore(float Pressure){
        // Count mixed samples, independent of frame rate, pause and network
        // stalls. Swap arrangements on the 180-second boundary, keeping the
        // region / boss and current pressure even across many rotations.
        if(Next.Theme.Count&&Played==TrackSamples){
            Out=Song;
            Song=Next;
            Song.Drive=Out.Drive;
            Next=Out;
            Next.Theme.Rewind();Next.Drums.Rewind();
            Fade=FadeLength=LongFade;
            TailWeight=0;
            Played=0;
        }
        if(Next.Theme.Count)++Played;
        Song.Drive+=(Pressure-Song.Drive)*(Pressure>Song.Drive?.00016f:.000034f);
        const float Music=Song.Read();
        if(!Fade)return Music;
        float Before=Out.Read();
        if(TailWeight>0)Before=Blend(Before,Tail.Read(),TailWeight);
        return Blend(Music,Before,float(Fade--)/FadeLength);
    }
    void Ambience(const TCHAR* key,float gain){
        if(RoomKey!=key){
            RoomOut=Room;OldRoomGain=RoomGain;RoomFade=Rate;
            RoomKey=key;
            Room=Clips.FindRef(RoomKey);Room.Loop=true;
        }
        RoomGain=gain;
    }
    void Speak(const FString& Key,int Echo){
        if(Key==Spoken)return;
        if(Line.Live()){
            RetiringLine=Line;
            FadeVoice=SpeechFade;
        }
        Spoken=Key;
        Line={};
        if(!Key.IsEmpty()){
            if(Echo)Line=Clips.FindRef(TEXT("v1")+Key);
            if(!Line.Count)Line=Clips.FindRef(TEXT("v0")+Key);
        }
    }
    float PulsePhase=0, PulseLevel=0;
    void Render(USoundWaveProcedural* Source,int32 Requested){
        constexpr int32 Block=1024;
        int16 PCM[Block];
        // Unreal can request larger blocks on mobile. Keep the audio-thread
        // lock bounded and release it before enqueuing each rendered buffer.
        while(Requested>0){
            const int32 Count=FMath::Min(Block,Requested);
            {
                FScopeLock guard(&Transport);
                Mix(PCM,Count,MixLevel,PressureTarget,PerilTarget);
            }
            Source->QueueAudio(reinterpret_cast<const uint8*>(PCM),Count*2);
            Requested-=Count;
        }
    }
    void Mix(int16* PCM,int32 Count,float Level,float Pressure,float Peril){
        for(int i=0;i<Count;i++){
            const float Music=ReadScore(Pressure);
            const bool Speaking=Line.Live();
            ScoreGain+=.00094f*(Level*(Speaking?.39f:1.f)-ScoreGain);
            EffectsGain+=.0012f*((Speaking?.43f:1.f)-EffectsGain);
            float Total=ChargeVoice.Read();
            const float air=Room.Read()*RoomGain;
            Total+=RoomFade?Blend(air,RoomOut.Read()*OldRoomGain,float(RoomFade--)/Rate):air;
            PulseLevel+=(Peril-PulseLevel)*.00061f;
            if(PulseLevel>.001f){
                // Two damped low notes per beat. Keep the pulse on the same
                // volume and dialogue ducking path as the other effects.
                PulsePhase+=1.f/24000;
                if(PulsePhase>.68f)PulsePhase-=.68f;
                const float beat=PulsePhase>.155f?PulsePhase-.155f:PulsePhase;
                Total+=PulseLevel*(PulsePhase>.155f?1970.f:3540.f)*FMath::Exp(-32*beat)*FMath::Sin(420*beat);
            }
            for(auto& Voice:Effects)if(Voice.Live())Total+=Voice.Read();
            float speech=Line.Read();
            if(FadeVoice>0)speech=Blend(speech,RetiringLine.Read(),float(FadeVoice--)/SpeechFade);
            Total=Music*ScoreGain+speech*.96f+Total*EffectsGain;
            // Soft knee on simultaneous spell, boss and horde transients.
            float Mag=FMath::Abs(Total);
            if(Mag>24000.f){
                const float Excess=Mag-24000.f;
                Total=(Total<0?-1.f:1.f)*(24000.f+8700.f*Excess/(8700.f+Excess));
            }
            PCM[i]=int16(Total);
        }
    }
};
// A callback in flight may finish after EndPlay. It owns only the sample
// bank and mixer state. No UObject or expedition is retained by the delegate.
TSharedRef<FSoundStage,ESPMode::ThreadSafe> SoundOwner=MakeShared<FSoundStage,ESPMode::ThreadSafe>();
FSoundStage& SoundStage=SoundOwner.Get();

// Look back through the pre-mixed samples, then lead the speaker by 30 ms.
// A 20 ms RMS window drives the jaw without coupling animation to output volume.
float LiveVoice() const {
    FScopeLock guard(&SoundStage.Transport);
    const auto& line=SoundStage.Line;
    if(!SoundStage.Stream||!line.Live())return 0.f;
    const int32 pos=line.Index-SoundStage.Stream->GetAvailableAudioByteCount()/2+720;
    const int32 lo=FMath::Max(0,pos-240),hi=FMath::Min(line.Count,pos+240);
    if(lo>=hi)return 0.f;
    float energy=0;
    for(int i=lo;i<hi;i+=2){
        int16 sample;
        FMemory::Memcpy(&sample,line.Data+2*i,2);
        energy+=FMath::Square(sample/32768.f);
    }
    return FMath::Clamp((FMath::Sqrt(energy*2/(hi-lo))-.009f)*6.8f,0.f,1.f);
}

#include "RealmAudio.inl"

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
            if(E.slot==0&&E.who>=0&&E.who<G.localPlayers){
                const float strength=ChargeForce(G.player(E.who).shotCharge);
                if(strength>0){
                    S.Cue(TEXT("sburst"),strength*(Local?.59f:.31f*Gain));
                    if(Local){
                        FScopeLock guard(&S.Transport);
                        S.ChargeVoice.Thump=0;
                        S.ChargeVoice.Boom=strength;
                    }
                }
            }
            break;
        case Night::Pulse: case Night::Strike:
            S.Cue(TEXT("sburst"),Gain*.38f);break;
        case Night::DragonInhale:
            if(G.map<3){S.Cue(TEXT("xhiss"),.53f);break;}
            // Dawn sweeps, Dusk casts starfall. Their calls also telegraph
            // who is winding up when just one of them is in the camera.
            if(G.dragon.round==4){
                const bool Dusk=G.court.moonOnly||(G.twinsApart()&&G.court.move==Sim::Starfall);
                S.Cue(Dusk?TEXT("sdusk"):TEXT("sdawn"),.58f);
                if(G.twinsApart()&&G.court.move==Sim::Shears)S.Cue(TEXT("sdusk"),.41f);
            }else if(G.dragon.round==2&&G.court.serial%3==2)S.Cue(TEXT("ssirocco"),.47f);
            else if(G.dragon.round==3&&G.court.serial%3==1)S.Cue(TEXT("sasterion"),.49f);
            else S.Cue(TEXT("sbreath"),.56f);
            break;
        case Night::DragonBreath: case Night::DragonClaw:
            S.Cue(G.map>=3?TEXT("sburst"):E.type==Night::DragonBreath?TEXT("xflame"):TEXT("xclaw"),.66f);break;
        case Night::DragonWake: case Night::DragonSlain: case Night::DragonFled:
            if(G.map<3){
                S.Cue(E.type==Night::DragonSlain?TEXT("xgroan"):E.type==Night::DragonFled?TEXT("xwing"):
                    G.dragon.round==5?TEXT("xfather"):G.dragon.round==4?TEXT("xmother"):TEXT("xdrake"),.74f);
            }else S.Cue(TEXT("stoll"),.55f);
            break;
        case Night::MotherArrival:
            if(G.map<3)S.Cue(G.map==1?TEXT("xthunder"):TEXT("xwing"),.78f);
            break;
        case Night::MotherLanded:
            if(G.map<3)S.Cue(TEXT("xstone"),.66f);
            break;
        case Night::BoulderImpact:S.Cue(TEXT("xstone"),Gain*.73f);break;
        case Night::DuelTell:S.Cue(TEXT("sbreath"),.34f);break;
        case Night::DuelRelease:S.Cue(TEXT("sburst"),.43f);break;
        case Night::MirrorReturn:S.Cue(TEXT("srift"),.31f);break;
        case Night::DungeonEntered:S.Cue(TEXT("stoll"),.51f);break;
        case Night::MeadowCleared:case Night::AdventureClue:S.Cue(TEXT("skey"),.42f);break;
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
        TWeakPtr<FSoundStage,ESPMode::ThreadSafe> WeakSound(SoundOwner);
        S.Stream->OnSoundWaveProceduralUnderflow.BindLambda([WeakSound](USoundWaveProcedural* Source,int32 Requested){
            if(auto Mixer=WeakSound.Pin())Mixer->Render(Source,Requested);
        });
        S.Player->SetSound(S.Stream);
        S.Player->RegisterComponent();
        UE_LOG(LogTemp,Display,TEXT("ASTRA score | %d clips at 24000 Hz"),S.Clips.Num());
    }
    if(!S.Stream)return;
    if(!S.RealmsTried&&!Menu&&G.map!=4){
        S.RealmsTried=true;
        S.RealmsAvailable=S.Load(DataDir()/TEXT("Realms.pcm"),true);
        if(!S.RealmsAvailable){UE_LOG(LogTemp,Warning,TEXT("Realm audio unavailable. Run node Astra/Art/realms-audio.mjs"));}
        else UE_LOG(LogTemp,Display,TEXT("REALMS audio | %d clips incl. dual-channel scores"),S.Clips.Num());
    }
    if(S.Suspended!=Paused){S.Player->SetPaused(Paused);S.Suspended=Paused;}
    if(Paused)return;
    UpdateTransport(dt,DialogueKey);
    if(!S.Player->IsPlaying())S.Player->Play();
}

void UpdateTransport(float dt,const FString& DialogueKey){
    auto& S=SoundStage;
    FScopeLock guard(&S.Transport);
    const bool Crossing=!Menu && G.descending();
    if(S.LastMenu!=Menu||G.age<S.GameAge){
        RealmAudio={};
        if(S.LastMenu!=Menu)S.ScoreKey.Empty();
        S.LastMenu=Menu;S.LastPearls=0;S.LastRings=0;
        S.WhaleCalling=false;S.RevealTime=-1;
        S.LastTransition=false;S.Gliding=false;S.LiftTone=S.Steps=0.f;S.Spoken.Empty();
        S.Line={};S.RetiringLine={};S.FadeVoice=0;S.ChargeVoice={};
        for(auto& FX:S.Effects)FX={};
    }
    const float DrawTime=Menu||InSky()||InDraw()?0.f:ChargeHeld(Seat);
    S.ChargeVoice.Draw(G.party[Seat].type,DrawTime/Sim::MaxCharge,ChargePose(DrawTime));
    S.GameAge=G.age;
    if(!Menu&&!G.won&&!G.over){
        if(Crossing&&!S.LastTransition)S.CueLocked(TEXT("srift"),.52f);
        if(!Crossing&&G.orrery.serial){
            if((G.orrery.fired&~S.LastRings)!=0)S.CueLocked(TEXT("sheal"),.58f);
            S.LastRings=G.orrery.fired;
        }
        if((G.nacre.mask&~S.LastPearls)!=0)S.CueLocked(TEXT("spearl"),.54f);
        S.LastPearls=G.nacre.mask;
        if(!InSky()&&!InDraw()&&!Crossing&&!G.courtScene()&&!G.soaring(Seat)&&G.party[Seat].hp>0&&G.player(Seat).jumpHeight<.01f){
            const bool flying=G.player(Seat).sprinting;
            S.LiftTone=FMath::Max(0.f,S.LiftTone-dt);
            if(flying&&!S.Gliding&&S.LiftTone<=0){S.CueLocked(TEXT("srift"),.13f);S.LiftTone=1.f;}
            S.Gliding=flying;
            S.Steps-=dt;
            if(!flying&&!G.mounted(Seat)&&G.party[Seat].moving>.03f&&S.Steps<=0){
                S.CueLocked(TEXT("sstep"),.076f);S.Steps=G.party[Seat].moving<.64f?.41f:.295f;
            }
        }
    }
    S.LastTransition=Crossing;
    const int Echo=G.crossing.revolutions?1:0;
    const int Stage=G.dragon.round;
    const int Phase=G.dragon.state;
    const bool InCourt=Stage>=1&&Stage<=6&&Phase>=2&&Phase<=6;
    const bool Release=Stage>=1&&Stage<=6&&(Phase==7||Phase==9);
    // Let the creature clear the water before the first cry. Other
    // characters narrate over it with the standard dialogue ducking.
    const bool WhaleNow=!Menu&&G.whaleScene();
    if(WhaleNow&&!S.WhaleCalling){
        // Surf belongs to the cinematic breach. There is no gameplay
        // countdown to dodge the ocean, even on the return journey.
        S.CueLocked(TEXT("stide"),.21f);
        S.CueLocked(TEXT("swhale"),.85f);
    }
    S.WhaleCalling=WhaleNow;
    if(!Menu&&G.map==4&&!Crossing&&Phase==2){
        const float TimeInShot=G.dragon.elapsed;
        if(S.RevealTime<.9f&&TimeInShot>=.9f){
            if(Stage==2)S.CueLocked(TEXT("ssirocco"),.99f);
            if(Stage==3)S.CueLocked(TEXT("sasterion"),.99f);
            if(Stage==4)S.CueLocked(TEXT("sdawn"),.91f);
        }
        if(Stage==4&&S.RevealTime<2.3f&&TimeInShot>=2.3f)S.CueLocked(TEXT("sdusk"),.91f);
        S.RevealTime=TimeInShot;
    }else S.RevealTime=-1;
    const bool realms=!Menu&&G.map!=4&&S.RealmsAvailable;
    if(!realms)S.Ambience(TEXT(""),0.f);
    float Pressure=0.f;
    if(realms)Pressure=RealmScore();
    else if(Menu)S.StartMusic(TEXT("title"),true,TEXT("shore10"));
    else if(G.won)S.StartMusic(TEXT("noon"),true,TEXT("shore00"));
    else if(Crossing)
        S.StartMusic(FString::Printf(TEXT("film%d"),G.crossing.destination),false);
    else if(InCourt)S.StartMusic(FString::Printf(TEXT("court%d%d"),Echo,Stage),true,
                                FString::Printf(TEXT("court%d%d"),1-Echo,Stage));
    else if(Release)S.StartMusic(FString::Printf(TEXT("clear%d%d"),Echo,Stage),false);
    else if(G.soaring(Seat))S.StartMusic(TEXT("flight"),false);
    else {
        static constexpr const TCHAR* SecondMovements[]={
            TEXT("strand"),TEXT("deep"),TEXT("escapement"),TEXT("frost")
        };
        const int ZoneId=G.crossing.depth;
        S.StartMusic(FString::Printf(TEXT("shore%d%d"),Echo,ZoneId),true,SecondMovements[ZoneId]);
    }
    S.Speak(Menu?FString():realms?RealmDialogue():DialogueKey,Echo);
    if(!Menu&&!G.over&&!G.won&&!Crossing&&!Release){
        if(InCourt&&!realms){
            const float Life=G.dragon.hp/FMath::Max(1.f,G.dragon.maxHp);
            Pressure=Phase==2?.12f:FMath::Clamp(.31f+1.f-Life,0.f,1.f);
        }else if(!InDraw()&&!InSky()&&!G.whaleScene()&&!G.soaring(Seat)){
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
    const float MusicGain=MusicMode==0?0.f:MusicMode==1?.4f/.78f:1.f;
    const auto& hero=G.party[Seat];
    const float peril=Menu||Paused||Cinema()||hero.hp<=0||G.won||G.over?0.f:
        1-FMath::SmoothStep(.055f,.23f,hero.hp/FMath::Max(1.f,hero.maxHp));
    S.MixLevel=MusicGain*(Menu?.51f:G.over?.19f:Crossing&&G.crossing.destination<4?.49f:.57f);
    S.PressureTarget=Pressure;
    S.PerilTarget=peril;
}
