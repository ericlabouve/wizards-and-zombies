// Stormflight keeps the simulation in track space. Rotate neither the input
// nor hit volumes when the rider banks. The landscape flows past the origin.
using FFlight=Night::Stormflight;
#include "../../Relay/sky-wire.inl"
FVector SkyFeet[4]{};
FRotator SkyRotations[4]{};
FVector SkyFoot=FVector::ZeroVector,BlackFoot=FVector::ZeroVector;
FVector AirAt(float x,float y,float d)const{
    return FVector(d,Sky.pathX(d)+x,Sky.pathY(d)+y);
}
#include "SharedFlight.inl"
FSharedFlight SkyRig;
template<class TAction>
void SkyCastInput(FFlight::Input& input,TAction&& pressed){
    // Only a two-button mouse chord maps to a special. Blocking while
    // holding RT must not consume the player's equipped spell on a pad.
    const bool primary=pressed(EKeys::LeftMouseButton);
    const bool secondary=!Trackpad&&pressed(EKeys::RightMouseButton);
    const bool chord=primary&&secondary;
    input.cast=(primary&&!chord)||pressed(EKeys::Gamepad_RightTrigger)||pressed(EKeys::Z);
    input.guard=(secondary&&!chord)||pressed(EKeys::Gamepad_LeftShoulder)||pressed(EKeys::X)||(Trackpad&&pressed(EKeys::Q));
    input.special=chord||pressed(EKeys::Gamepad_RightShoulder)||(Trackpad?pressed(EKeys::E):
        pressed(EKeys::MiddleMouseButton)||pressed(EKeys::C));
}
template<class TTap>
int SkyCycle(TTap&& pressed){
    const bool left=pressed(Trackpad?EKeys::T:EKeys::Q)||pressed(EKeys::Gamepad_DPad_Left);
    const bool right=pressed(Trackpad?EKeys::R:EKeys::E)||pressed(EKeys::Gamepad_DPad_Right)||(Trackpad&&pressed(EKeys::Tab));
    return int(right)-int(left);
}
FFlight::Input SharedSkyControl(int i,bool& skip){
    auto held=[&](FKey key){return LocalHeld(i,key);};
    auto tapped=[&](FKey key){return LocalPressed(i,key);};
    auto action=[&](FKey key){return held(key)||tapped(key);};
    FFlight::Input input;
    auto& rider=Sky.players[i];
    if(CouchSlots[i]>=2&&rider.knows(CouchSlots[i]))rider.equipped=CouchSlots[i];
    if(const int turn=SkyCycle(tapped))rider.cycle(turn);
    CouchSlots[i]=rider.equipped;
    input.x=held(EKeys::D)-held(EKeys::A)+LocalAxis(i,EKeys::Gamepad_LeftX);
    input.y=held(EKeys::W)-held(EKeys::S)+LocalAxis(i,EKeys::Gamepad_LeftY);
    input.drift=held(EKeys::LeftShift)||held(EKeys::Gamepad_FaceButton_Left);
    SkyCastInput(input,action);
    skip|=tapped(EKeys::Enter)||tapped(EKeys::SpaceBar)||tapped(EKeys::Gamepad_FaceButton_Bottom);
    return input;
}
void SharedSkyInput(float dt){
    FFlight::Input controls[2]{};
    bool skip=false;
    for(int i=0;i<2;i++){
        auto& c=controls[i];
        c=SharedSkyControl(i,skip);
        if(Test>=121&&Test<=124){
            c.cast=true;
            c.x=(i?1.f:-1.f)*.29f;
            c.y=i?.13f:-.08f;
            c.drift=Test==121;
            if(Test==123&&i)c.special=true;
        }
    }
    Slot=CouchSlots[0];
    AdvanceSky(dt,controls,skip);
}
float SkyAspect()const{
    int32 width=0,height=0;
    PC->GetViewportSize(width,height);
    return height>0?float(width)/height:16.f/9;
}

void SkyReview(int trial){
    int seats=0;
    if(!G.online&&FParse::Value(FCommandLine::Get(),TEXT("FlightReviewSeats="),seats)&&seats>=2&&seats<=4){
        if(seats==2)G.configureParty(2,false,(Hero+1)%4,true);
        G.localPlayers=seats;
        for(int i=0;i<seats;i++){
            if(seats>2)G.prepareHuman(i,(Hero+i)%4);
            G.restoreProgress(Night::totalXPForLevel(2),0,i);
            if(i<2)CouchSlots[i]=2;
        }
        Sky.start(seats,false,&G);
    }
    auto& p=Sky.players[0];
    First=trial==124&&!SharedRun();
    if(trial==120){Sky.age=4;return;}
    Sky.step(0,nullptr,true);
    if(trial==121||trial==124){
        FFlight::Input left[4]{};
        left[1].x=.43f;left[1].y=.09f;
        left[0].x=.26f;left[0].drift=true;
        for(int i=0;i<269;i++)Sky.step(1.f/60,left);
    }
    if(trial==122)Sky.stage=FFlight::Aster;
    if(trial==123){Sky.stage=FFlight::Dragon;Sky.target.hp=Sky.target.maxHp=11592;}
    if(SharedRun()&&trial==124){
        p.x=-8.5f;p.y=.4f;Sky.players[1].x=8;Sky.players[1].y=7.7f;
    }
    if(SharedRun()&&trial==122)Sky.players[1].x=9;
    if(SharedRun()&&trial==128)Sky.players[1].hp=0;
    SkyRig={};
    if(trial==125){Sky.stage=FFlight::Crash;Sky.age=4.8f;}
    if(trial==126){Sky.stage=FFlight::Summon;Sky.age=1.35f;}
    if(trial==127){Sky.stage=FFlight::Portal;Sky.age=.7f;}
    if(trial==128){Sky.time=149;Sky.gap=200;}
    if(trial==129){Sky.stage=FFlight::Crash;Sky.age=8.95f;}
    G.invulnerable=3;
    p.hp=seats>2&&FParse::Param(FCommandLine::Get(),TEXT("FlightReviewSpectator"))?0:p.maxHp;
}
void SkyInput(float dt){
    if(SharedRun()){SharedSkyInput(dt);return;}
    if(GameTap(EKeys::V)||GameTap(EKeys::Gamepad_RightThumbstick))First=!First;
    if(const int turn=SkyCycle([&](FKey key){return GameTap(key);}))Change(turn);
    if(!G.online)Sky.players[0].equipped=Slot;
    const bool skip=GameTap(EKeys::Enter)||GameTap(EKeys::SpaceBar)||GameTap(EKeys::Gamepad_FaceButton_Bottom);
    FFlight::Input controls[4]{};
    auto& in=controls[0];
    in.x=GameHeld(EKeys::D)-GameHeld(EKeys::A)+Axis(EKeys::Gamepad_LeftX);
    in.y=GameHeld(EKeys::W)-GameHeld(EKeys::S)+Axis(EKeys::Gamepad_LeftY);
    auto held=[&](FKey key){return GameHeld(key)||GameTap(key);};
    in.drift=GameHeld(EKeys::LeftShift)||GameHeld(EKeys::Gamepad_FaceButton_Left);
    SkyCastInput(in,held);
    if(Test>=121&&Test<=124){in.cast=true;in.x=.16f*FMath::Cos(Time*1.1f);}
    if(G.online){
        const bool exercise=FParse::Param(FCommandLine::Get(),TEXT("PartyExercise"))&&PartyURL.StartsWith(TEXT("ws://127.0.0.1:"));
        if(exercise){in.cast=true;in.x=Seat?-.17f:.13f;}
        PartyTick(dt,FSkyWire::Encode(Sky,in,Slot,skip||(exercise&&Sky.stage==FFlight::Summit&&PartyFrame>=4)),!First);
        return;
    }
    AdvanceSky(dt,controls,skip);
}
void SkyPartyStep(const Sim::PlayerInput* commands){
    FFlight::Input controls[4]{};
    const bool skip=FSkyWire::Decode(Sky,commands,controls);
    AdvanceSky(1.f/30,controls,skip);
}
void AdvanceSky(float dt,const FFlight::Input* controls,bool skip){
    const auto& rider=Sky.players[Seat];
    const float hurt=rider.hit,cast=rider.cast,impact=Sky.target.hit;
    const auto before=Sky.stage;
    Sky.step(dt,controls,skip);
    if(SharedRun()){
        if(Sky.age<=dt*1.01f||before!=Sky.stage)SkyRig={};
        SkyRig.follow(FSharedFlight::frame(Sky,SkyAspect()),dt);
    }
    if(before!=Sky.stage)ResetButtons();
    if(!PartyReplay){
        // RealmAudio owns timed cinematic cues, including the opening
        // portal, first wing beat and the mount hitting the summit.
        if(before!=Sky.stage){
            if(Sky.stage==FFlight::Race)SoundStage.Cue(TEXT("srift"),.45f);
            if(Sky.stage==FFlight::Summon)SoundStage.Cue(TEXT("sbreath"),.6f);
            if(Sky.stage==FFlight::Crash)SoundStage.Cue(TEXT("sburst"),.75f);
        }
        if(rider.cast>cast){
            static const TCHAR* names[]={TEXT("scast0"),TEXT("scast1"),TEXT("scast2"),TEXT("scast3")};
            SoundStage.Cue(names[rider.wizard&3],.52f);
        }
        if(Sky.target.hit>impact)SoundStage.Cue(TEXT("sburst"),.25f);
        if(rider.hit>hurt)SoundStage.Cue(TEXT("sburst"),.56f);
    }
    for(int i=0;i<Sky.count;++i){
        auto& actor=G.party[i];const auto& source=Sky.players[i];
        actor.hp=source.hp;actor.casting=source.cast*2;actor.hurt=source.hit*.25f;
        actor.p={source.x,0};G.player(i).castMana=source.mana;
    }
    G.age+=dt;
    G.won=Sky.stage==FFlight::Victory;
    G.over=Sky.stage==FFlight::Defeat;
}
void AirRibbon(float x,float height,float width,FLinearColor color,float twist=0){
    for(int j=0;j<=76;j++){
        const float d=j*2.f-10.f;
        const float wave=twist*FMath::Sin((Sky.distance+d)*.119f);
        const auto p=AirAt(x,height+wave,d);
        FLinearColor hue=color;
        hue.A*=1-FMath::SmoothStep(78.f,140.f,d);
        Plasma.Vertex(p-FVector(0,width,0),FLinearColor(hue.R,hue.G,hue.B,0));
        Plasma.Vertex(p,hue);
        Plasma.Vertex(p+FVector(0,width,0),FLinearColor(hue.R,hue.G,hue.B,0));
        if(j)Plasma.Row(3);
    }
}
void SkyCourse(){
    for(int side:{-1,1}){
        const auto edge=FLinearColor(.13f,.86f,1,.65f);
        AirRibbon(9.7f*side,-.33f,1.02f,edge);
        AirRibbon(10.25f*side,.05f,.19f,FLinearColor(.95,.52,.12,.76),.39f);
        AirRibbon(9.65f*side,.04f,.12f,FLinearColor(.76,.94,1,.62),-.3f);
        for(int i=0;i<14;i++){
            const float d=i*9-4-FMath::Fmod(Sky.distance,9.f);
            const auto p=AirAt(side*9.6f,-.24f,d);
            const float yaw=FMath::RadiansToDegrees(FMath::Atan(.5f*(Sky.pathX(d+1)-Sky.pathX(d-1))));
            const auto q=Rotary(0,yaw);
            Ray(p,p+q.RotateVector(FVector(-1.22,side*.74,.06)),5,.82f);
            Ray(p,p+q.RotateVector(FVector(-1.22,side*-.74,.06)),0,.82f);
        }
    }
    // Wisps following the course tangent provide parallax even in first person.
    for(int i=0;i<54;i++){
        const float d=FMath::Fmod(921.f+47*i-Sky.distance,67.f);
        const float z=(i*109%31)*.36f-.93f;
        const float x=(i&1?-1:1)*(6.88f+.42f*(i*5%19));
        const FVector at=AirAt(x,z,d<0?d+67:d);
        Ray(at,at+FVector(Sky.players[Seat].turbo>0?2.6:.68,0,0),i%4?0:5,.17f);
    }
}
void SkyDart(FVector at,FVector dir,float scale,int color){
    const auto q=FRotationMatrix::MakeFromZ(dir).Rotator();
    Put(Gems(color),at,q,FVector(.23,.23,.65)*scale);
    Put(Gems(6),at+dir*(.12*scale),q,FVector(.13,.13,.46)*scale);
    Ray(at,at-dir*(scale*2.9f),color,.96f*scale);
    for(int i=0;i<4;i++){
        const double phase=Time*9+i*PI*.5;
        Ray(at,at+FVector(-dir.X*1.18,.28*FMath::Cos(phase),.28*FMath::Sin(phase))*scale,color,.49f*scale);
    }
}
#include "FlightMagic.inl"
void SkyObstacles(){
    for(const auto& cloud:Sky.clouds)if(cloud.active&&cloud.d>-5){
        const auto center=AirAt(cloud.x,cloud.y,cloud.d);
        const float r=cloud.r;
        const float birth=1-FMath::SmoothStep(137.f,161.f,cloud.d);
        if(birth<=0)continue;
        const float drift=Sky.time*.78f+cloud.x;
        const float nearFade=FMath::SmoothStep(-1.f,2.8f,cloud.d);
        const float visible=r*birth*nearFade;
        // Keep a readable thunderhead silhouette at distance. At contact
        // the opaque lobes dissipate, leaving only mist across the camera.
        if(visible>.01f){
            Put("TempestShelf",center,FRotator(0,drift*11,6*FMath::Sin(drift)),FVector(visible));
            if(cloud.d<92)for(int k=0;k<5;k++){
                const float arc=drift*.8f+k*1.2566f;
                const auto knot=center+FVector(-.24+.11*FMath::Cos(arc*2),.71*FMath::Sin(arc),.59*FMath::Cos(arc))*visible;
                Put("TempestRoll",knot,FRotator(arc*43,arc*23,drift*55),FVector(.34,.39,.32)*visible);
            }
        }
        for(int strip=0;strip<5;strip++){
            const float theta=strip*PI*.2f+Sky.time*.18f;
            const FVector axis(0,FMath::Cos(theta),FMath::Sin(theta));
            const FVector side(0,-axis.Z,axis.Y);
            for(int j=0;j<=10;j++){
                const float t=j*.2f-1;
                const double spread=.64*FMath::Sqrt(FMath::Max(0.f,1-t*t));
                const auto at=center+(axis*t+FVector(.32*FMath::Sin(theta*4+2*t+Time),0,0))*r;
                Plasma.Vertex(at-side*(r*spread),FLinearColor(.07,.33,.15,0));
                Plasma.Vertex(at,FLinearColor(.15f+.1f*FMath::Cos(theta*3),.55,.19,.61f*(1-t*t)));
                Plasma.Vertex(at+side*(r*spread),FLinearColor(.46,.81,.12,0));
                if(j)Plasma.Row(3);
            }
        }
        // Forks crawl along the camera-facing shelf. Their envelope
        // changes gradually so the cue remains legible with flashes off.
        const float surge=ReduceFlashes?.58f:.62f+.36f*FMath::Cos(9*drift);
        FVector last=center+FVector(-.5,-.28,.92)*visible;
        if(visible>.01f)for(int k=1;k<=10;k++){
            const float jolt=FMath::Sin(6*drift+k*7.7+cloud.x);
            const auto pt=center+FVector(-.65-.42*FMath::Sin(k*.3),.21*jolt+.055*k-.3,.87-k*.19)*visible;
            Ray(last,pt,6,3.1f*surge);
            if(k==4||k==7){
                const auto fork=pt+FVector(.09,k==4?-.33:.34,-.27)*visible;
                Ray(pt,fork,2,2.1f*surge);
                Ray(fork,fork+FVector(.1,jolt*.17,-.22)*visible,6,1.2f*surge);
            }
            last=pt;
        }
    }
    FlightMagic();
    for(const auto& bolt:Sky.bolts)if(bolt.active){
        int color=bolt.fire?1:3;
        if(bolt.warning>0){
            const auto mark=AirAt(bolt.aimX,bolt.aimY,1.8f);
            Band(mark,bolt.r,1,FRotator(90,0,0),1.65f);
            Band(mark,bolt.r*(1+bolt.warning),color,FRotator(90,0,0),.58f);
        }else{
            auto point=AirAt(bolt.x,bolt.y,bolt.d);
            SkyDart(point,FVector(-1,0,0),bolt.fire?2.3f:1.5f,color);
            for(int j=0;j<6;j++){
                FVector a=point+FVector(j*.4,.4*FMath::Sin(Time*24+j*3.7),.29*FMath::Cos(j*2.6));
                Ray(point,a,j%2?color:6,1.3f);point=a;
            }
        }
    }
}

#include "StormGate.inl"
#include "StormScenes.inl"
void DrawSky(){
    if(Sky.stage==FFlight::Portal){SkyPursuit();return;}
    SkyBackdrop();
    const auto phase=Sky.stage;
    const float t=Sky.age;
    const bool summit=phase==FFlight::Summit;
    const bool crash=phase==FFlight::Crash;
    const float landing=crash?1-FMath::SmoothStep(3.8f,6.25f,t):0.f;
    const float launch=crash?landing:summit?FMath::SmoothStep(7.5f,10.f,t):1.f;
    FStormMotion::Beat strokes[4]{};
    for(int i=0;i<Sky.count;i++){
        const auto& rider=Sky.players[i];
        auto& stroke=strokes[i];
        stroke=FStormMotion::sample(Sky,i,ReduceMotion);
        auto& foot=SkyFeet[i];
        foot=FVector(stroke.stagger,rider.x,rider.y*launch+stroke.lift);
        if(crash)foot=FVector(-.14-15*landing,rider.x,5.24*landing);
        SkyRotations[i]=FRotator(stroke.pitch,stroke.yaw,stroke.roll);
    }
    for(int i=0;i<Sky.count;i++){
        if(Sky.players[i].hp>0&&(Eyes!=i||Sky.flying()))
            DrawUnicorn(SkyFeet[i],SkyRotations[i],false,launch,strokes[i].phase,strokes[i].stride,i);
    }
    SkyFoot=SharedRun()?(SkyFeet[0]+SkyFeet[1])*.5:SkyFeet[Seat];
    if(summit){SkyDeparture(t);return;}
    if(crash){SkyImpact(t);return;}
    SkyCourse();
    const auto& b=Sky.target;
    const float lost=phase==FFlight::Lost?FMath::SmoothStep(0.f,4.f,t):0.f;
    const bool summon=phase==FFlight::Summon;
    BlackFoot=AirAt(b.x,b.y,b.d)+FVector(lost*67,0,lost*17);
    if(summon){VyrArrival();return;}
    float attack=0;
    for(auto& bolt:Sky.bolts)if(bolt.active)attack=FMath::Max(attack,bolt.warning);
    if(phase!=FFlight::Dragon){
        DrawUnicorn(BlackFoot,FRotator(4,0,FMath::Sin(Time*2)*13),true,1,Time*6.6f,Time*9);
        DrawAster({float(BlackFoot.Y),float(-BlackFoot.X)},{0,attack>0?1.f:-1.f},1.05f,0,attack,b.hit,0,0,0,.68f+float(BlackFoot.Z));
        if(b.slow>0)Band(BlackFoot+FVector(0,0,1.1),2,0,FRotator(0,Time*60,26));
    }else{
        const auto pt=BlackFoot+FVector(0,0,1.5+.4*FMath::Cos(Time*3));
        DrawSkyDragon(pt,FRotator(-7,180,FMath::Sin(Time*1.2)*11),1.56f,b.hit,attack);
    }
    if(Sky.flying())SkyObstacles();
}
void SkyLens(FVector& eye,FVector& target,float& fov)const{
    const float t=Sky.age;
    const int watched=FSharedFlight::watch(Sky,Seat);
    const auto& p=Sky.players[watched];
    fov=74;
    if(Sky.stage==FFlight::Portal){
        const float travel=FMath::SmoothStep(1.94f,4.4f,t);
        eye=SkyFoot+FVector(-(Sky.count>2?4.89:3.25)+4.07*travel,-2.52+2.4*travel,2.42-.72*travel);
        target=SkyFoot+FVector(2.4+1.14*travel,0,1.26);
        fov=Sky.count>2?84:69;return;
    }
    if(Sky.stage==FFlight::Summit){
        if(t<1.85f){
            eye=SkyFoot+FVector(3.38,-6.1,3.6);
            target=SkyFoot+FVector(-2,0,1.33);
            if(Sky.count>2){eye=FVector(-10.4,.3,5.13);target=FVector(-1.,0.,1.3);}
        }else if(t<5.15f){
            const float u=FMath::SmoothStep(2.8f,5.15f,t);
            eye=FVector(7.15+5*u,-7.07,2.24+3.1*u);
            target=BlackFoot+FVector(0,-.54,1.7);
            fov=57+14*u;
        }else{
            const float u=FMath::SmoothStep(5.17f,8.64f,t);
            const FVector side=SkyFoot+FVector(2.06,-5.26,2.17);
            const FVector back=SkyFoot+FVector(-7.5,.14,4.44);
            eye=FMath::Lerp(side,back,u);
            target=SkyFoot+FVector(1.92*u,-.74*(1-u),1.38);
            fov=58+25*u;
            if(Sky.count>2)eye.X-=3.18*(1-u);
        }
        return;
    }
    if(Sky.stage==FFlight::Crash){
        const float u=FMath::SmoothStep(3.46f,7.9f,t);
        const float shock=ReduceMotion?0.f:.092f*FMath::Sin(57*t)*FMath::SmoothStep(2.29f,2.35f,t)*(1-FMath::SmoothStep(2.4f,3.02f,t));
        eye=FMath::Lerp(FVector(1,-9,4.3+shock),FVector(6,2.83,1.76),u);
        target=FMath::Lerp(BlackFoot+FVector(0,0,1),FVector(10.49,.35,1.38),u);
        fov=73-23*u;return;
    }
    if(Sky.stage==FFlight::Summon){
        const auto call=FStormMotion::call(t);
        const float u=FMath::SmoothStep(.16f,1.61f,t);
        const float lunge=FMath::SmoothStep(2.39f,3.45f,t);
        eye=BlackFoot+FVector(-4.96-8.8*u,-3.38-2.43*u+4.8*lunge,2.6+2*u);
        target=BlackFoot+FVector(1.79*u,1.14*u,1.88+3.38*u-3.29*call.pass);
        fov=45+29*u-4*call.roar;
        return;
    }
    if(SharedRun()){
        const auto rig=SkyRig.range>0?SkyRig:FSharedFlight::frame(Sky,SkyAspect());
        const float reach=FSharedFlight::TargetDistance;
        fov=FSharedFlight::Field;
        eye=FVector(-rig.range,rig.lateral-rig.turn*rig.range,rig.height+rig.range*(FSharedFlight::Drop+.06f));
        target=FVector(reach,rig.lateral+rig.turn*reach,rig.height-reach*FSharedFlight::Drop+.06*rig.range);
        return;
    }
    const float rush=ReduceMotion?0.f:FMath::Min(1.f,p.turbo);
    const bool fp=First&&Sky.flying()&&watched==Seat;
    fov=(fp?90:83)+7*rush;
    // Let the observer ride at the same saddle when teammates pass close.
    const double tandem=SkyFeet[watched].X;
    const double heave=ReduceMotion?0.:.32*(SkyFeet[watched].Z-p.y);
    eye=fp?FVector(tandem-.08,p.x,2.87+p.y+heave):FVector(tandem-7.5-.77*rush,p.x*.95,p.y+4.44);
    target=AirAt(p.x*.88f,fp?p.y+1.16f:p.y+.15f,16.f);
}

#include "StormHud.inl"
template<typename TBox,typename TSay,typename TMeter>
void SharedSkyHUD(float w,float h,TBox& box,TSay& say,TMeter& meter){
    using C=FLinearColor;
    const C ink(.008f,.014f,.035f,.87f),paper(.95f,.96f,1),red(1,.22f,.13f),green(.35f,.98f,.72f),blue(.28f,.61f,1);
    const C hues[]={C(1,.71f,.26f),C(.27f,.91f,1)};
    const float m=w*.5f;
    int32 width=0,height=0;PC->GetViewportSize(width,height);
    auto project=[&](const FVector& position,FVector2D& pixel){
        if(!width||!height||!PC->ProjectWorldLocationToScreen(position*100,pixel,true))return false;
        pixel.X*=w/width;pixel.Y*=h/height;
        return true;
    };
    FVector2D target;
    if(project(BlackFoot+FVector(0,0,1.58),target)){
        // Split the brackets by player. A soft bracket is a miss. The matching
        // rider card tells that player which way to steer to obtain tracking.
        const float x=FMath::Clamp(float(target.X),48.f,w-48);
        const float y=FMath::Clamp(float(target.Y),119.f,h-155);
        for(int i=0;i<2;i++){
            const auto& rider=Sky.players[i];
            if(rider.hp<=0)continue;
            const float side=i?1.f:-1.f;
            C color=hues[i];color.A=rider.locked?1:.43f;
            const float edge=x+side*(rider.locked?25.f:36.f);
            box(edge-2,y-13,4,26,color);
            for(float dy:{-13.f,10.f})box(edge-(i?10.f:0.f),y+dy,10,3,color);
        }
    }
    FVector2D earlier(0,0);
    for(int i=0;i<2;i++){
        const auto& p=Sky.players[i];
        const C accent=hues[i];
        const FString name=UTF8_TO_TCHAR(Night::roster[p.wizard].name);
        const float edge=i?w-332:23;
        const auto keyName=[&](FKey keyboard,FKey pad){return SkyKeys(i,keyboard,pad);};
        const bool danger=FSharedFlight::danger(Sky,i)||FSharedFlight::inCloudPath(Sky,i);
        const int dx=FSharedFlight::alignX(Sky,i),dy=FSharedFlight::alignY(Sky,i);
        const auto align=dx>0?TEXT("Steer right"):dx<0?TEXT("Steer left"):dy>0?TEXT("Climb"):TEXT("Dive");
        const auto prompt=p.hp<=0?TEXT("Fallen"):danger?TEXT("Dodge!"):p.locked?TEXT("Locked"):align;
        const auto alert=p.hp<=0||danger?red:p.locked?green:paper;
        if(p.hit>0){
            const C flash(1,.12,.04,(ReduceFlashes?.18f:.65f)*p.hit);
            box(i?w-10:0,0,10,h,flash);
        }
        box(edge,24,309,83,ink);box(edge,24,3,83,accent);
        say(edge+16,32,name,22,accent,false,159);
        say(edge+197,35,prompt,18,alert,false,102);
        if(p.hp<=0){
            say(edge+16,70,TEXT("Rejoin at the next battle"),16,paper);
            continue;
        }
        say(edge+16,63,FString::Printf(TEXT("%d km/h"),FMath::RoundToInt(p.speed*3.6f)),17,paper);
        const auto label=p.turbo>0?TEXT("Boosting"):p.drift>.25f?TEXT("Release"):TEXT("Drift into turns");
        say(edge+126,63,keyName(EKeys::LeftShift,EKeys::Gamepad_FaceButton_Left)+TEXT("   ")+label,16,p.drift>.25f?accent:paper,false,172);
        meter(edge+16,91,278,p.turbo>0?p.turbo/1.2f:p.drift,accent,5);
        if(p.turbo<=0)box(edge+85,88,2,11,paper);
        // Label each rider at the saddle, offsetting converging nameplates.
        FVector2D tag;
        if(project(SkyFeet[i]+FVector(0,0,3.58),tag)){
            tag.X=FMath::Clamp(tag.X,58.,double(w-58));
            tag.Y=FMath::Clamp(tag.Y,123.,double(h-153));
            if(i&&FMath::Abs(earlier.X-tag.X)<98&&FMath::Abs(earlier.Y-tag.Y)<26)
                tag.Y+=earlier.Y<150?28:-28;
            earlier=tag;
            box(tag.X-47,tag.Y-11,94,23,ink);
            say(tag.X,tag.Y-9,name,16,accent,true,88);
        }
        const float left=i?w-460:23;
        box(left,h-118,437,98,ink);box(left,h-118,3,98,accent);
        say(left+16,h-109,FString::Printf(TEXT("%.0f HP"),p.hp),16,red);
        meter(left+89,h-102,118,p.hp/p.maxHp,red,7);
        say(left+226,h-109,FString::Printf(TEXT("%.0f MP"),p.mana),16,blue);
        meter(left+301,h-102,117,p.mana/p.maxMana,blue,7);
        for(int j=0;j<3;j++)SkySpellCard(i,j,left+75+j*144,h-80,133,accent,box,say,meter);
        if(p.guard>0||p.shield>0){
            box(left,h-149,133,27,ink);
            say(left+67,h-146,SkyGuard(p),17,blue,true,121);
        }
    }
    box(m-164,h-94,328,67,ink);
    const auto a=SkySelect(0),b=SkySelect(1);
    const auto keys=a==b?a:a+TEXT(" / ")+b;
    say(m,h-84,LocalMouse(0)?SkySteer()+TEXT(" / Left stick    Steer"):FString(TEXT("Left stick    Steer")),17,paper,true,308);
    say(m,h-58,keys+TEXT("    Change spell"),16,paper,true,308);
}

template<typename TBox,typename TSay,typename TMeter>
void SkyHUD(float w,float h,TBox& box,TSay& say,TMeter& meter){
    using C=FLinearColor;
    const C gold(1,.67,.25),sky(.21,.84,1),white(.98,.97,.91),blood(1,.21,.12),ink(.006,.012,.034,.86);
    const float m=w*.5f,t=Sky.age;
    const auto& p=Sky.players[Seat];
    if(!Sky.flying()){
        FString line;
        switch(Sky.stage){
            case FFlight::Portal:
                line=G.localPlayers>1?TEXT("Take the other gate. We’ll cut him off at the summit."):TEXT("That’s the storm peak. I know a shorter way.");
                break;
            case FFlight::Summit:
                line=t<1.85f?TEXT("High above the Drowned Reliquary"):t<5.15f?TEXT("Keep up, little bones!"):
                     t<8.3f?TEXT("The white herd knows the way. Fly!"):TEXT("Close the gap in 2:30. Hit Aster with spells to slow him!");
                break;
            case FFlight::Summon:line=TEXT("Vyr! Tear the sky out from under them!");break;
            case FFlight::Crash:line=t<6.6f?TEXT("The dragon falls. Aster is losing control!"):TEXT("No more gates, Aster. It’s over.");break;
            case FFlight::Lost:line=Sky.timedOut?TEXT("We lost his trail. Back to the summit!"):TEXT("The storm’s too strong. Fall back!");break;
            default:return;
        }
        box(0,0,w,58,ink);box(0,h-86,w,86,ink);
        say(m,18,TEXT("II     /     STORMFLIGHT"),20,gold,true);
        say(m,h-60,line,24,white,true,w-420);
        say(w-188,h-49,KeyPair(EKeys::Enter,EKeys::Gamepad_FaceButton_Bottom)+TEXT("   Skip"),17,sky);
        return;
    }
    SkyPursuitCard(m,box,say,meter);
    if(SharedRun()){SharedSkyHUD(w,h,box,say,meter);return;}
    const int watched=FSharedFlight::watch(Sky,Seat);
    const bool alive=p.hp>0;
    const auto& looking=Sky.players[watched];
    const bool boost=looking.turbo>0;
    const auto status=boost?TEXT("Boost"):looking.drift>=.25f?TEXT("Release"):looking.haste>0?TEXT("Haste"):TEXT("Drift");
    box(26,24,259,83,ink);
    say(44,34,TEXT("S T O R M F L I G H T"),17,gold);
    say(44,58,FString::Printf(TEXT("%d km/h     %s"),FMath::RoundToInt(looking.speed*3.6f),status),20,white);
    meter(44,88,217,boost?looking.turbo/1.2f:looking.drift,looking.drift>=.25f?gold:sky);
    if(!boost)box(98,85,2,12,white);
    int32 sx,sy;PC->GetViewportSize(sx,sy);
    FVector2D pixel;
    if(PC->ProjectWorldLocationToScreen((BlackFoot+FVector(0,0,1.6))*100,pixel,true)){
        if(sx>0&&sy>0){
            float x=pixel.X*w/sx,y=pixel.Y*h/sy;
            if(y>169&&y<h-180&&x>40&&x<w-40){
                C hue=looking.locked?gold:sky;
                for(int sign:{-1,1}){
                    box(x+sign*31-2,y-8,4,16,hue);
                    box(x-8,y+sign*31-2,16,4,hue);
                }
                const int dx=FSharedFlight::alignX(Sky,watched),dy=FSharedFlight::alignY(Sky,watched);
                const auto prompt=looking.locked?TEXT("Locked"):dx<0?TEXT("Steer left"):dx>0?TEXT("Steer right"):dy>0?TEXT("Climb"):TEXT("Dive");
                box(x-51,y+38,102,24,ink);
                say(x,y+42,prompt,16,hue,true,99);
            }
        }
    }
    if(p.hit>0){
        C flash(1,.09,.02,(ReduceFlashes?.11f:.36f)*p.hit);
        box(0,0,11,h,flash);box(w-11,0,11,h,flash);
    }
    if(Sky.count>1){
        int row=0;
        FVector2D names[4]{};
        int n=0;
        for(int i=0;i<Sky.count;i++)if(i!=Seat){
            const auto& ally=Sky.players[i];
            const float y=132.f+row++*47;
            const auto color=FlightPigment(ally.wizard);
            box(24,y,229,42,ink);
            const FString name=SkyName(i);
            say(37,y+5,name,17,ally.hp>0?white:blood,false,128);
            const FString statusText=i==watched?FString(TEXT("Watching")):
                ally.hp>0?FString::Printf(TEXT("%d HP"),FMath::CeilToInt(ally.hp)):FString(TEXT("Down"));
            say(207,y+5,statusText,15,ally.hp>0?sky:blood,true,76);
            meter(37,y+30,201,ally.hp/ally.maxHp,color,5);
            FVector2D tag;
            if(sx<=0||sy<=0||ally.hp<=0||i==watched||
                !PC->ProjectWorldLocationToScreen((SkyFeet[i]+FVector(0,0,3.61))*100,tag,true))continue;
            tag.X*=w/sx;tag.Y*=h/sy;
            for(int k=0;k<n;k++)if(FMath::Abs(tag.X-names[k].X)<148&&FMath::Abs(tag.Y-names[k].Y)<27)tag.Y-=27;
            if(tag.X<82||tag.X>w-82||tag.Y<155||tag.Y>h-170||(tag.X<327&&tag.Y<292))continue;
            names[n++]=tag;
            box(tag.X-72,tag.Y-11,144,23,ink);
            say(tag.X,tag.Y-9,name,16,white,true,134);
            box(tag.X-72,tag.Y+11,144,2,color);
        }
    }
    if(!alive){
        box(m-243,h-109,486,67,ink);
        say(m,h-101,TEXT("Watching  ")+SkyName(watched),21,gold,true,462);
        say(m,h-72,TEXT("Return at the next battle"),17,white,true);
        return;
    }
    const bool danger=FSharedFlight::danger(Sky,Seat),cloud=FSharedFlight::inCloudPath(Sky,Seat);
    const bool race=Sky.stage==FFlight::Race;
    FString tip;
    if(danger)tip=Sky.stage==FFlight::Dragon?TEXT("Dodge the fire!"):TEXT("Dodge the lightning!");
    else if(cloud)tip=TEXT("Dodge the poison cloud!");
    else if(FMath::Abs(p.x)>8.2f)tip=TEXT("Steer off the rail to regain speed");
    else if(race&&Sky.time<6.f)tip=TEXT("Your unicorn accelerates automatically");
    else if(race&&Sky.time<15.f)tip=TEXT("Hold drift into a turn, then release past the mark");
    else if(!race&&Sky.age<6.f)tip=TEXT("Line up the target and hold your attack");
    if(!tip.IsEmpty()){
        box(m-224,h-139,448,33,ink);
        say(m,h-132,tip,18,danger||cloud?blood:gold,true,433);
    }
    box(24,h-111,290,86,ink);
    say(41,h-100,SkyName(Seat),18,white,false,107);
    say(204,h-100,SkyGuard(p),17,sky,true,126);
    say(41,h-72,FString::Printf(TEXT("%d HP"),FMath::CeilToInt(p.hp)),16,white);
    say(41,h-49,FString::Printf(TEXT("%d MP"),FMath::FloorToInt(p.mana)),16,white);
    meter(112,h-68,185,p.hp/p.maxHp,blood,8);
    meter(112,h-45,185,p.mana/p.maxMana,sky,8);
    box(m-263,h-98,526,73,ink);
    for(int i=0;i<3;i++)SkySpellCard(Seat,i,m+(i-1)*172,h-86,159,gold,box,say,meter);
    box(w-304,h-111,280,86,ink);
    say(w-289,h-99,SkySteer()+TEXT(" / Stick    Steer"),17,white,false,255);
    say(w-289,h-75,KeyPair(EKeys::LeftShift,EKeys::Gamepad_FaceButton_Left)+TEXT("    Drift into turns"),17,white,false,255);
    say(w-289,h-51,SkySelect(Seat)+TEXT("    Change spell"),17,white,false,255);
}
