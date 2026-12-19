// Eye reactions and the lower lip are separate fitted Blender inserts.
// Their origins sit on the upper lid and lip seam respectively, so scaling
// only local Z follows the curvature without sliding over the face.
struct FExpression {
    float Jaw=0,Accent=0,Reaction=0;
    static float Blink(float elapsed){
        const float close=FMath::SmoothStep(0.f,.069f,elapsed);
        return close*(1-FMath::SmoothStep(.103f,.206f,elapsed));
    }
    static float BlinkAt(float t,int model,int index){
        // Varied spacing and an occasional double blink. Use the actor's
        // animation clock so that pause, slow motion and replay all agree.
        const float p=FMath::Fmod(t+model*.813f+index*2.911f,12.63f);
        return Blink(p-4.46f)+Blink(p-7.42f)+Blink(p-7.78f)+Blink(p-11.92f);
    }
    void Follow(float dt,float speech,float pain){
        Jaw+=(speech-Jaw)*(1-FMath::Exp(-dt*(speech>Jaw?34.f:18.f)));
        Accent+=(Jaw-Accent)*(1-FMath::Exp(-dt*8.f));
        Reaction+=(pain-Reaction)*(1-FMath::Exp(-dt*(pain>Reaction?46.f:20.f)));
    }
} Expression[4];

void FaceReaction(int index,int model,bool switched,bool fallen,float dt,float clock,
                  float hurt,float charging,const FVector& pivot,FQuat& head){
    auto& expression=Expression[index];
    if(switched)expression={};
    bool speaking=false;
    if(index==0&&G.adventure&&!fallen){
        // Adventure keys ending in w0..w3 belong to the lead wizard.
        // Aster, the narrator and other players must not mouth the line.
        const FString& voice=SoundStage.Spoken;
        const int32 n=voice.Len();
        speaking=n>=4&&voice[n-2]==TEXT('w')&&voice[n-1]==TEXT('0')+model;
    }
    const bool staged=PortraitStudy.Active&&PortraitStudy.Reactions;
    const float volume=staged?(PortraitStudy.Shot==2?.79f:0.f):speaking?LiveVoice():0.f;
    const float pain=staged?(PortraitStudy.Shot==1?.75f:0.f):hurt;
    expression.Follow(dt,volume,pain);
    const float accent=expression.Accent;
    if((accent>.01f||pain>.01f)&&!fallen){
        const float emphasis=expression.Jaw-accent;
        head=head*Rotary(accent*2.2f-emphasis*5.f-pain*2.4f,
            FMath::Sin(clock*3.1f+model)*accent*3.f,(model%2?1.f:-1.f)*(pain*4.f+accent*1.8f));
    }
    // The previous camera position is sufficient for visual culling.
    // Allow a generous margin so turns into view already have a live pose.
    const FVector eye=Lens->GetActorLocation()*.01-pivot;
    if(!staged&&(eye.SizeSquared()>64.||FVector::DotProduct(eye,head.GetForwardVector())<-.14))return;
    const float blink=staged?(PortraitStudy.Shot==0?1.f:0.f):FExpression::BlinkAt(clock,model,index);
    const float close=fallen?1.f:FMath::Max(blink,FMath::Clamp(
        expression.Reaction*.85f+.18f*charging+.09f*accent,0.f,1.f));
    const float talk=fallen?0.f:FMath::Clamp(expression.Jaw*1.18f+expression.Reaction*.58f,0.f,1.f);
    static constexpr float pivotZ[4][2]={
#include "BlinkBind.inl"
    };
    static constexpr const char* lids[]={"ABlink0","ABlink1","ABlink2","ABlink3"};
    static constexpr const char* mouth[]={"APartedLip0","APartedLip1","APartedLip2","APartedLip3"};
    if(close>.08f)
        Put(lids[model],pivot+head.RotateVector(FVector(0,0,pivotZ[model][0])),head.Rotator(),FVector(1,1,close));
    if(talk>.08f)
        Put(mouth[model],pivot+head.RotateVector(FVector(0,0,pivotZ[model][1])),head.Rotator(),FVector(1,1,talk));
}
