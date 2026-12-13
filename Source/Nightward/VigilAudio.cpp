#include "VigilAudio.h"
#include "Sound/SoundWaveProcedural.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

namespace
{
constexpr int32 MixRate=24000, TransitionFrames=7200;

float StemSample(const TArray<uint8>& Data,int32 Offset)
{
    const int32 Bits=int32(Data[Offset])|(int32(Data[Offset+1])<<8);
    return float(Bits>=32768?Bits-65536:Bits)/32768.f;
}

float NextScoreFrame(const TArray<uint8>& Data,int32& Frame,float Bed,float Drums)
{
    if (Data.IsEmpty()) return 0;
    const int32 At=Frame*4;
    const float Mix=Bed*StemSample(Data,At)+Drums*StemSample(Data,At+2);
    if (++Frame>=Data.Num()/4) Frame=0;
    return Mix;
}
}

void FVigilAudio::Clear()
{
    for(auto& Track:ScoreCache) Track.Empty();
    Frame=OutgoingFrame=CrossfadeLeft=0;
    for(auto& Cue:Encounter)Cue.Cursor=-1;
    ScoreMap=OutgoingMap=-1;
    BedGain=DrumGain=CastDuck=0;
    for (auto& V:Voices) V={};
}

void FVigilAudio::PrepareScore(int32 Track)
{
    static const TCHAR* Names[]={TEXT("vesper"),TEXT("cinder"),TEXT("moonwell"),TEXT("wayfarer"),TEXT("reliquary"),TEXT("starling"),TEXT("broodmother"),TEXT("stormflight"),TEXT("tempest")};
    static_assert(UE_ARRAY_COUNT(Names)==UE_ARRAY_COUNT(ScoreCache));
    TArray<uint8>& Data=ScoreCache[Track];
    if(!Data.IsEmpty())return;
    const FString File=FPaths::ProjectContentDir()/FString::Printf(TEXT("Data/Score/%s.pcm"),Names[Track]);
    if(!FFileHelper::LoadFileToArray(Data,*File) || Data.Num()%4!=0)Data.Empty();
}

void FVigilAudio::MixScore(int32 Map,bool Playing,int32 Wave,float Threat,float FrameTime)
{
    if(Playing && Map>=0 && Map<3)PrepareEncounterAudio();
    if(Map>=0 && Map<UE_ARRAY_COUNT(ScoreCache) && ScoreMap!=Map)
    {
        PrepareScore(Map);
        if(Map<3)PrepareScore(MotherTrack);
        OutgoingMap=ScoreMap;
        OutgoingFrame=Frame;
        CrossfadeLeft=TransitionFrames;
        Frame=0;
        ScoreMap=Map;
    }
    const float Level=MusicLevel==2?0.f:MusicLevel==1?.42f:1.f;
    TargetBed=(Playing?.43f:.21f)*Level;
    TargetDrums=Level*(Playing ? (.16f+.22f*FMath::Clamp(Threat*.76f+FMath::Max(0,Wave-1)*.045f,0.f,1.f)) : Map==3?.10f:.012f);
    // Two recent tick intervals provide headroom while keeping casts responsive.
    BufferFrames=FMath::Clamp(FMath::CeilToInt(FrameTime*MixRate*2),768,2048);
}

void FVigilAudio::PrepareEncounterAudio()
{
    if(bEncounterLoaded)return;
    bEncounterLoaded=true;
    const TCHAR* Files[]={TEXT("dragon-wake"),TEXT("dragon-ascent"),TEXT("horde-scream"),
                          TEXT("mother-descent"),TEXT("mother-landing"),TEXT("mother-claw")};
    static_assert(UE_ARRAY_COUNT(Files)==static_cast<int>(FCue::Count));
    for(int I=0;I<UE_ARRAY_COUNT(Files);++I){
        const FString Path=FPaths::ProjectContentDir()/FString::Printf(TEXT("Data/%s.pcm"),Files[I]);
        auto& PCM=Encounter[I].PCM;
        if(!FFileHelper::LoadFileToArray(PCM,*Path)||PCM.Num()%2)PCM.Empty();
    }
}

void FVigilAudio::PlayCue(FCue Cue,float Gain,float Rate,float Delay)
{
    if(bMuted)return;
    PrepareEncounterAudio();
    auto& Voice=Encounter[static_cast<int>(Cue)];
    if(Voice.PCM.Num()<4)return;
    Voice.Cursor=0;Voice.Rate=Rate;Voice.Gain=Gain;
    Voice.DelayFrames=FMath::RoundToInt(MixRate*Delay);
}

void FVigilAudio::DragonRoar(int Map,int Round)
{
    if(bMuted||Map<0||Map>=3)return;
    constexpr float Rates[]={.97f,.85f,1.08f};
    PlayCue(FCue::Roar,.83f,Rates[Map]*(Round==5?.60f:Round==4?.77f:1.f),Round>=4?.16f:0.f);
    AccentCast(true);
}

void FVigilAudio::AccentCast(bool Releasing)
{
    CastDuck=FMath::Max(CastDuck,Releasing?.34f:.15f);
}

void FVigilAudio::ResetFoley()
{
    StepPhase=WalkBlend=0;
    bLeftStep=false;
    CallWait=1;BirdWait=1.1f;BreezeWait=2.7f;bBirdReply=false;
}

void FVigilAudio::Travel(float Dt,float Motion,bool OnGround,int Map,float Distance,int EnemyKind,bool Riding)
{
    if(Map==3){
        BirdWait-=Dt;BreezeWait-=Dt;
        if(BirdWait<=0){
            const float Soft=.035f*FMath::Clamp(Distance/12.f,.45f,1.f);
            const float Pitch=(bBirdReply?.88f:1.f)*(.96f+(Seed&63)*(.08f/63));
            Note(2040*Pitch,2660*Pitch,.21f,Soft,.03f);
            Note(2620*Pitch,2030*Pitch,.25f,Soft*.85f,.04f,.28f);
            if(!bBirdReply) Note(1990*Pitch,2370*Pitch,.15f,Soft*.73f,.035f,.67f);
            BirdWait=(bBirdReply?5.4f:2.2f)+(Seed&255)*(.95f/255);
            bBirdReply=!bBirdReply;
        }
        if(BreezeWait<=0){
            Note(33,22,1.30f,.018f,5.10f,0,.08f);
            Note(41,27,.77f,.011f,4.35f,.49f,.14f);
            BreezeWait=4.6f+(Seed&255)*(3.0f/255);
        }
    }
    // Match the hero's leg animation. Each half-cycle lands a different heel.
    WalkBlend+=(Motion-WalkBlend)*(1-FMath::Exp(-14*Dt));
    StepPhase+=Dt*(Riding?7.4f:10.5f)*WalkBlend;
    if (StepPhase>=PI)
    {
        StepPhase-=PI;
        bLeftStep=!bLeftStep;
        const float P=bLeftStep?.94f:1.07f;
        const float Level=OnGround ? WalkBlend*.13f : 0;
        if (Riding && Level>.018f)
        {
            const float Click=Map==2 ? .6f : 1.f;
            for (int32 Beat=0;Beat<3;Beat++)
            {
                const float Delay=Beat*.082f,Gain=Level*(Beat==1?.72f:1.05f);
                Note((109+Beat*7)*P,61,.17f,Gain,.35f,Delay,.21f);
                Note((510+Beat*61)*P,214,.062f,Gain*.50f*Click,1.5f,Delay,.68f);
            }
        }
        else if (Level>.018f)
        {
            Note(102*P,41,.145f,Level*(Map==3?.68f:1.f),.52f,0,.16f);
            if(Map==3) Note(270*P,107,.16f,Level*.23f,2.3f,.065f,.46f);
            if (Map==0) Note(680*P,153,.12f,Level*.38f,1.1f,.026f,.46f);
            if (Map==1)
            {
                Note(438*P,322*P,.22f,Level*.58f,.16f,.006f);
                Note(825*P,654*P,.15f,Level*.28f,.16f,.018f);
            }
            if (Map==2)
            {
                Note(177*P,64,.18f,Level*.62f,2.1f,.012f,.15f);
                Note(487*P,208,.12f,Level*.27f,2.3f,.059f,.55f);
            }
        }
    }
    CallWait=FMath::Max(0.f,CallWait-Dt);
    if (Distance<12 && CallWait<=0)
    {
        const float Near=1-Distance/12,Gain=.039f+.095f*Near;
        const float Pitch=EnemyKind==4?49.f:EnemyKind==3?184.f:EnemyKind==2?69.f:EnemyKind==1?141.f:96.f;
        Note(Pitch*.86f,Pitch*1.18f,.45f,Gain,.81f,0,.08f);
        Note(Pitch*2.1f,Pitch*1.35f,.51f,Gain*.63f,.75f,.13f,.13f);
        CallWait=2.55f-1.23f*Near+(Seed&255)*(.65f/255);
    }
}

void FVigilAudio::OpenObject(bool Gate,int Map)
{
    if (Gate)
    {
        const float H=Map==2?92.f:Map==1?157.f:117.f;
        Note(H,H*.43f,.81f,.20f,1.5f,0,.12f);
        Note(H*2.16f,H*.91f,.62f,.16f,.9f,.09f,.25f);
        Note(70,33,.26f,.21f,.75f,.57f,.22f);
    }
    else
    {
        Note(650,182,.08f,.16f,.9f,0,.47f);
        Note(172,314,.36f,.14f,.52f,.05f,.22f);
        Note(693,1040,.45f,.11f,.024f,.24f);
    }
}

void FVigilAudio::Note(float Frequency,float End,float Duration,float Volume,float Grain,float Delay,float Filter)
{
    for(auto& Voice:Voices)
    {
        if(Voice.Age<Voice.Life) continue;
        Voice={Frequency,End,-Delay,Duration,0,Volume,Grain,0,Filter};
        break;
    }
}

void FVigilAudio::Fill(USoundWaveProcedural* Sound)
{
    constexpr int32 Rate=MixRate, Capacity=2048;
    if (!Sound) return;
    const int32 Count=BufferFrames-Sound->GetAvailableAudioByteCount()/int32(sizeof(int16));
    if(Count<=0)return;
    static const TArray<uint8> Empty;
    const auto& Score=ScoreMap>=0?ScoreCache[ScoreMap]:Empty;
    const auto& Outgoing=OutgoingMap>=0?ScoreCache[OutgoingMap]:Empty;
    int16 Samples[Capacity];
    for(int32 I=0;I<Count;I++)
    {
        BedGain+=(TargetBed-BedGain)*.0004f;
        DrumGain+=(TargetDrums-DrumGain)*(MusicLevel==2?.0012f:.00012f);
        CastDuck*=.99977f;
        float S=NextScoreFrame(Score,Frame,BedGain,DrumGain);
        if (CrossfadeLeft>0)
        {
            const float T=float(CrossfadeLeft--)/TransitionFrames;
            S=(1-T)*S+T*NextScoreFrame(Outgoing,OutgoingFrame,BedGain,DrumGain);
            if (CrossfadeLeft==0) OutgoingMap=-1;
        }
        S*=1-CastDuck;
        if (Score.IsEmpty())
        {
            BassPhase=FMath::Fmod(BassPhase+2*PI*55/Rate,2*PI);
            PadPhase=FMath::Fmod(PadPhase+2*PI*82.41f/Rate,2*PI);
            S+=(.015f*FMath::Sin(BassPhase)+.01f*FMath::Sin(PadPhase))*BedGain/.43f;
        }
        for(auto& V:Voices)
        {
            if(V.Age>=V.Life)continue;
            V.Age+=1.f/Rate;
            if(V.Age<0)continue;
            const float Fade=FMath::Max(0.f,1-V.Age/V.Life);
            const float Freq=FMath::Lerp(V.EndHz,V.Hz,Fade*Fade);
            V.Phase=FMath::Fmod(V.Phase+2*PI*Freq/Rate,2*PI);
            Seed=Seed*1664525u+1013904223u;
            V.Low+=(((Seed>>16)/32768.f-1)-V.Low)*V.Filter;
            const float Grain=V.Low*V.Noise;
            S+=(FMath::Sin(V.Phase)+Grain)*Fade*Fade*V.Level*FMath::Min(V.Age*130,1.f);
        }
        for(auto& Cue:Encounter){
            if(Cue.Cursor<0)continue;
            if(Cue.DelayFrames>0){--Cue.DelayFrames;continue;}
            const int32 FrameIndex=int32(Cue.Cursor),Offset=FrameIndex*2;
            S+=Cue.Gain*FMath::Lerp(StemSample(Cue.PCM,Offset),StemSample(Cue.PCM,Offset+2),Cue.Cursor-FrameIndex);
            Cue.Cursor+=Cue.Rate;
            if(int32(Cue.Cursor)+1>=Cue.PCM.Num()/2)Cue.Cursor=-1;
        }
        OutputGain+=((bMuted?0.f:1.f)-OutputGain)*.009f;
        Samples[I]=int16(FMath::Clamp(S*OutputGain,-.9f,.9f)*30000);
    }
    Sound->QueueAudio(reinterpret_cast<const uint8*>(Samples),Count*sizeof(int16));
}
