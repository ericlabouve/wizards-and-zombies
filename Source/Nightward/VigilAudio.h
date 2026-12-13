#pragma once

#include "CoreMinimal.h"

class USoundWaveProcedural;

struct FVigilVoice
{
    float Hz=0,EndHz=0,Age=0,Life=0,Phase=0,Level=0,Noise=0, Low=0, Filter=1;
};

struct FVigilAudio
{
    FVigilVoice Voices[24];
    float BassPhase=0, PadPhase=0;
    uint32 Seed=127;
    static constexpr int32 MotherTrack=6, FlightTrack=7, TempestTrack=8;
    TArray<uint8> ScoreCache[9];
    int32 ScoreMap=-1, OutgoingMap=-1, Frame=0, OutgoingFrame=0, CrossfadeLeft=0;
    float BedGain=0, DrumGain=0, TargetBed=.36f, TargetDrums=0, CastDuck=0;
    int32 BufferFrames=1024, MusicLevel=0;
    bool bMuted=false;
    float OutputGain=1,StepPhase=0,WalkBlend=0,CallWait=1;
    float BirdWait=1.1f, BreezeWait=2.7f;
    bool bLeftStep=false,bBirdReply=false;
    enum class FCue : uint8 { Roar, Retreat, Horde, Descent, Landing, Claw, Count };
    struct FSample {
        TArray<uint8> PCM;
        float Cursor=-1,Rate=1,Gain=0;
        int32 DelayFrames=0;
    };
    FSample Encounter[static_cast<int>(FCue::Count)];
    bool bEncounterLoaded=false;
    void PrepareEncounterAudio();
    void PlayCue(FCue Cue,float Gain,float Rate=1,float Delay=0);
    void DragonRoar(int Map,int Round=1);
    void ResetFoley();
    void Travel(float Dt,float Motion,bool OnGround,int Map,float Distance,int EnemyKind,bool Riding);
    void OpenObject(bool Gate,int Map);
    void PrepareScore(int32 Track);
    void MixScore(int32 Map,bool Playing,int32 Wave,float Threat,float FrameTime);
    void Clear();
    void AccentCast(bool Releasing);
    void Note(float Frequency,float End,float Duration,float Volume,float Grain=0,float Delay=0,float Filter=1);
    void Fill(USoundWaveProcedural* Sound);
};
