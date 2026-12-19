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
FFlight::Input SharedSkyControl(int i,bool& skip){
    auto held=[&](FKey key){return LocalHeld(i,key);};
    auto tapped=[&](FKey key){return LocalPressed(i,key);};
    auto action=[&](FKey key){return held(key)||tapped(key);};
    FFlight::Input input;
    auto& rider=Sky.players[i];
    if(CouchSlots[i]>=2&&rider.knows(CouchSlots[i]))rider.equipped=CouchSlots[i];
    if(tapped(EKeys::Q)||tapped(EKeys::Gamepad_DPad_Left))rider.cycle(-1);
    if(tapped(EKeys::E)||tapped(EKeys::Gamepad_DPad_Right))rider.cycle(1);
    CouchSlots[i]=rider.equipped;
    input.x=held(EKeys::D)-held(EKeys::A)+LocalAxis(i,EKeys::Gamepad_LeftX);
    input.y=held(EKeys::W)-held(EKeys::S)+LocalAxis(i,EKeys::Gamepad_LeftY);
    input.drift=held(EKeys::LeftShift)||held(EKeys::Gamepad_FaceButton_Left);
    input.cast=action(EKeys::LeftMouseButton)||action(EKeys::Gamepad_RightTrigger)||action(EKeys::Z);
    input.guard=action(EKeys::RightMouseButton)||action(EKeys::Gamepad_LeftShoulder)||action(EKeys::X);
    input.special=action(EKeys::MiddleMouseButton)||action(EKeys::Gamepad_RightShoulder)||action(EKeys::C);
    if(input.guard&&input.cast){input.special=true;input.guard=input.cast=false;}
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
    if(!G.online&&FParse::Value(FCommandLine::Get(),TEXT("FlightReviewSeats="),seats)&&seats==2){
        G.configureParty(2,false,(Hero+1)%4,true);
        for(int i=0;i<2;i++){G.restoreProgress(Night::totalXPForLevel(2),0,i);CouchSlots[i]=2;}
        Sky.start(2,false,&G);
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
    p.hp=p.maxHp;
}
void SkyInput(float dt){
    if(SharedRun()){SharedSkyInput(dt);return;}
    if(GameTap(EKeys::V)||GameTap(EKeys::Gamepad_RightThumbstick))First=!First;
    if(GameTap(EKeys::Q)||GameTap(EKeys::Gamepad_DPad_Left))Change(-1);
    if(GameTap(EKeys::E)||GameTap(EKeys::Gamepad_DPad_Right))Change(1);
    if(!G.online)Sky.players[0].equipped=Slot;
    const bool skip=GameTap(EKeys::Enter)||GameTap(EKeys::SpaceBar)||GameTap(EKeys::Gamepad_FaceButton_Bottom);
    FFlight::Input controls[4]{};
    auto& in=controls[0];
    in.x=GameHeld(EKeys::D)-GameHeld(EKeys::A)+Axis(EKeys::Gamepad_LeftX);
    in.y=GameHeld(EKeys::W)-GameHeld(EKeys::S)+Axis(EKeys::Gamepad_LeftY);
    auto held=[&](FKey key){return GameHeld(key)||GameTap(key);};
    in.drift=GameHeld(EKeys::LeftShift)||GameHeld(EKeys::Gamepad_FaceButton_Left);
    in.cast=held(EKeys::LeftMouseButton)||held(EKeys::Gamepad_RightTrigger)||held(EKeys::Z);
    in.guard=held(EKeys::RightMouseButton)||held(EKeys::Gamepad_LeftShoulder)||held(EKeys::X);
    in.special=held(EKeys::MiddleMouseButton)||held(EKeys::Gamepad_RightShoulder)||held(EKeys::C);
    if(in.guard&&in.cast){in.special=true;in.guard=in.cast=false;}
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
    if(before!=Sky.stage){
        ResetButtons();
        if(Sky.stage==FFlight::Race)SoundStage.Cue(TEXT("srift"),.45f);
        if(Sky.stage==FFlight::Summon)SoundStage.Cue(TEXT("sbreath"),.6f);
        if(Sky.stage==FFlight::Crash)SoundStage.Cue(TEXT("sburst"),.75f);
    }
    if(rider.cast>cast){
        static const TCHAR* names[]={TEXT("scast0"),TEXT("scast1"),TEXT("scast2"),TEXT("scast3")};
        SoundStage.Cue(names[Hero],.52f);
    }
    if(Sky.target.hit>impact)SoundStage.Cue(TEXT("sburst"),.25f);
    if(rider.hit>hurt)SoundStage.Cue(TEXT("sburst"),.56f);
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

void SkyPortalAt(FVector center,float opacity){
    for(int ring=0;ring<6;ring++){
        const float a=Time*(ring%2?1.4f:-1.4f)+ring*1.07f;
        const float r=(1.22f+.13f*ring)*opacity;
        Band(center,r,ring%2?5:0,FRotator(90+3*FMath::Sin(a),5*FMath::Cos(a),0),1.f);
        for(int k=0;k<9;++k){
            float b=k*.69813f+a;
            Put(Gems(ring%2?5:0),center+FVector(.21*FMath::Cos(b*4),FMath::Cos(b)*r,FMath::Sin(b)*r),
                FRotator(0,0,b*57),FVector(.07,.064,.18)*opacity);
        }
    }
}
void DrawSky(){
    SkyBackdrop();
    const auto phase=Sky.stage;
    const float t=Sky.age;
    const bool summit=phase==FFlight::Summit,portal=phase==FFlight::Portal;
    const bool crash=phase==FFlight::Crash;
    const float launch=portal||crash?0.f:summit?FMath::SmoothStep(7.5f,10.f,t):1.f;
    const float drift=ReduceMotion?.28f:1.f;
    for(int i=0;i<Sky.count;i++){
        const auto& rider=Sky.players[i];
        const float rhythm=Time*6.f+1.31f*i;
        auto& foot=SkyFeet[i];auto& tilt=SkyRotations[i];
        foot=FVector(0,rider.x,rider.y*launch+.085*FMath::Sin(rhythm)*launch);
        if(SharedRun()&&Sky.flying()&&Sky.players[0].hp>0&&Sky.players[1].hp>0){
            // Riders who share a lane fly in tandem. This is a visual stagger
            // only, so both players can still aim at the centre of the lane.
            const float dx=Sky.players[0].x-Sky.players[1].x,dy=Sky.players[0].y-Sky.players[1].y;
            foot.X+=(i?1.12f:-1.12f)*(1-FMath::SmoothStep(.3f,2.15f,FMath::Sqrt(dx*dx+dy*dy)));
        }
        if(crash)foot=FVector(-2-i*.65,1.15+i*2.9,0);
        tilt=FRotator(launch*(rider.vy*1.1f+2*FMath::Sin(rhythm)),rider.vx*.72f,launch*rider.bank*27.f*drift);
    }
    for(int i=0;i<Sky.count;i++){
        if(Sky.players[i].hp>0&&(Eyes!=i||Sky.flying()))
            DrawUnicorn(SkyFeet[i],SkyRotations[i],false,launch,Time*6.f+1.31f*i,Time*8+i,i);
    }
    SkyFoot=SharedRun()?(SkyFeet[0]+SkyFeet[1])*.5:SkyFeet[Seat];
    if(portal){
        SkyPortalAt(FVector(3.8,0,1.5),FMath::SmoothStep(.2f,2.4f,t));
        for(int i=0;i<18;i++){
            const float a=i*.349f+Time;
            Ray(FVector(0,0,2.35),FVector(3.7,FMath::Sin(a)*1.6,1.7+FMath::Cos(a)*1.6),Hero,.32f);
        }
        return;
    }
    if(summit){
        float lift=FMath::SmoothStep(2.5f,5.8f,t);
        float roar=FMath::SmoothStep(4.9f,8.4f,t);
        BlackFoot=FVector(4+roar*52,-2.5+lift*2,1.5*lift+roar*15);
        DrawUnicorn(BlackFoot,FRotator(lift*19-18*roar,0,-4*lift),true,lift,Time*7,Time*10);
        DrawAster({float(BlackFoot.Y),float(-BlackFoot.X)},{0,-1},1,0,.8f*(1-roar),0,0,0,0,.63f+float(BlackFoot.Z));
        const float gate=1-FMath::SmoothStep(.2f,2.2f,t);
        if(gate>0)SkyPortalAt(FVector(-2.1,0,1.4),gate);
        if(roar>0)for(int i=0;i<7;i++)Ray(BlackFoot+FVector(0,(i-3)*.13,1),FVector(4,-1.3+(i-3)*.34,.17),3,.75f);
        return;
    }
    if(crash){
        const float hit=FMath::SmoothStep(0.f,3.25f,t);
        const float tumble=FMath::SmoothStep(3.25f,4.62f,t);
        BlackFoot=FVector(-4+hit*9+tumble*2.5,-1.6,11*(1-hit)+tumble*.65);
        DrawUnicorn(BlackFoot,FRotator(-32+hit*32,18*tumble,tumble*88),true,1-hit,Time*8,Time*10);
        const float fall=FMath::SmoothStep(3.f,5.35f,t);
        const float h=FMath::Max(0.f,float(BlackFoot.Z)+.65f+2.21f*FMath::Sin(PI*fall)-1.3f*fall);
        DrawAster({-1.6f+2*fall,float(-BlackFoot.X)-fall*3},{0,1},1,.38f*fall,.2f,tumble*(1-fall),0,0,0,h);
        if(t<4.5f)DrawSkyDragon(FVector(6+hit*8,7,13-15*hit),FRotator(-41,0,t*110),1.34f,1,0);
        if(t>3.15f&&t<5.5f)for(int i=0;i<34;i++){
            const float a=i*2.4f,u=(t-3.15f)/2.35f;
            Put(Gems(i%3?5:6),FVector(5+u*5*FMath::Cos(a),-1+u*5*FMath::Sin(a),FMath::Sin(u*PI)*(i%5+.3)),FRotator(t*99,a*68,0),FVector(.14*(1-u)));
        }
        return;
    }
    SkyCourse();
    const auto& b=Sky.target;
    const float lost=phase==FFlight::Lost?FMath::SmoothStep(0.f,4.f,t):0.f;
    const bool summon=phase==FFlight::Summon;
    BlackFoot=AirAt(b.x,b.y,b.d)+FVector(lost*67,0,lost*17);
    float attack=0;
    for(auto& bolt:Sky.bolts)if(bolt.active)attack=FMath::Max(attack,bolt.warning);
    if(phase!=FFlight::Dragon){
        DrawUnicorn(BlackFoot,FRotator(4,0,FMath::Sin(Time*2)*13),true,1,Time*6.6f,Time*9);
        DrawAster({float(BlackFoot.Y),float(-BlackFoot.X)},{0,attack>0?1.f:-1.f},1.05f,0,summon?1.f:attack,b.hit,0,0,0,.68f+float(BlackFoot.Z));
        if(b.slow>0)Band(BlackFoot+FVector(0,0,1.1),2,0,FRotator(0,Time*60,26));
    }
    if(summon||phase==FFlight::Dragon){
        const float u=summon?FMath::SmoothStep(1.12f,4.5f,t):1.f;
        const auto pt=BlackFoot+FVector(0,0,1.5+8*(1-u)+.4*FMath::Cos(Time*3));
        if(summon)SkyPortalAt(pt,2.3f*FMath::Sin(PI*t/4.5f));
        if(u>.02f)DrawSkyDragon(pt,FRotator(-7,180,FMath::Sin(Time*1.2)*11),1.56f*u,b.hit,attack);
    }
    if(Sky.flying())SkyObstacles();
}
void SkyLens(FVector& eye,FVector& target,float& fov)const{
    const float t=Sky.age;
    const auto& p=Sky.players[Seat];
    fov=74;
    if(Sky.stage==FFlight::Portal){eye={-3.8,-4.5,3.68};target={2,0,1.85};return;}
    if(Sky.stage==FFlight::Summit){
        const float u=FMath::SmoothStep(3.7f,8.6f,t);
        eye=FMath::Lerp(FVector(7,-6,2.6),SkyFoot+FVector(-6.4,.28,4.5),u);
        target=FMath::Lerp(BlackFoot+FVector(0,0,1.9),SkyFoot+FVector(6,0,1.68),u);
        return;
    }
    if(Sky.stage==FFlight::Crash){
        const float u=FMath::SmoothStep(3.25f,8.f,t);
        eye=FMath::Lerp(FVector(1,-9,4.3),FVector(6,3,2.5),u);
        target=FMath::Lerp(BlackFoot+FVector(0,0,1),FVector(10,.35,1.44),u);return;
    }
    if(Sky.stage==FFlight::Summon){
        eye=BlackFoot+FVector(-10,-7,3);
        target=BlackFoot+FVector(0,0,3+3*FMath::Sin(t*.69f));return;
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
    const bool fp=First&&Sky.flying();
    fov=(fp?90:83)+7*rush;
    eye=fp?FVector(-.08,p.x,2.87+p.y):FVector(-7.5-.77*rush,p.x*.95,p.y+4.44);
    target=AirAt(p.x*.88f,fp?p.y+1.16f:p.y+.15f,16.f);
}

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
        const auto keyName=[&](FKey keyboard,FKey pad){return ShortKey(GameplayKey(LocalMouse(i)?keyboard:pad));};
        const bool danger=FSharedFlight::danger(Sky,i);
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
        for(int j=0;j<3;j++){
            const int slot=j==2?p.equipped:j;
            const float x=left+75+j*144;
            const FString labelSpell=UTF8_TO_TCHAR(p.spell(slot).name);
            say(x,h-81,labelSpell,17,paper,true,137);
            FString key=j==0?keyName(EKeys::LeftMouseButton,EKeys::Gamepad_RightTrigger):
                j==1?keyName(EKeys::RightMouseButton,EKeys::Gamepad_LeftShoulder):
                keyName(EKeys::MiddleMouseButton,EKeys::Gamepad_RightShoulder);
            if(p.cooldown[slot]>.05f)key=FString::Printf(TEXT("%.1fs"),p.cooldown[slot]);
            say(x,h-54,key,15,p.mana<Night::spellManaCost(slot)?red:accent,true,130);
        }
    }
    box(m-164,h-94,328,67,ink);
    const FString switchKeys=ShortKey(GameplayKey(EKeys::Gamepad_DPad_Left))+TEXT(" ")+ShortKey(GameplayKey(EKeys::Gamepad_DPad_Right));
    const FString allKeys=LocalMouse(0)?ShortKey(GameplayKey(EKeys::Q))+TEXT(" ")+ShortKey(GameplayKey(EKeys::E))+TEXT(" / ")+switchKeys:switchKeys;
    say(m,h-84,LocalMouse(0)?TEXT("WASD / Left stick    Steer"):TEXT("Left stick    Steer"),17,paper,true,308);
    say(m,h-58,allKeys+TEXT("    Change spell"),16,paper,true,308);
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
    const bool racing=Sky.stage==FFlight::Race;
    if(!SharedRun()){
        box(26,26,255,86,ink);
        say(44,39,TEXT("S T O R M F L I G H T"),17,gold);
        say(44,65,FString::Printf(TEXT("%d km/h     %s"),FMath::RoundToInt(p.speed*3.6f),p.turbo>0?TEXT("Boost"):p.drift>.25f?TEXT("Release"):TEXT("Drift")),22,white);
        meter(44,96,216,p.drift,p.drift>.25f?gold:sky);
    }
    box(m-231,24,462,73,ink);
    if(racing){
        const int sec=FMath::Max(0,FMath::CeilToInt(FFlight::ChaseSeconds-Sky.time));
        say(m,37,FString::Printf(TEXT("Close the gap     %d m      %d:%02d"),FMath::CeilToInt(Sky.gap),sec/60,sec%60),23,sec<20?blood:white,true);
        meter(m-212,76,424,1-Sky.gap/FFlight::StartingGap,gold);
    }else{
        say(m,37,Sky.stage==FFlight::Aster?TEXT("Aster"):TEXT("The Storm Dragon"),25,gold,true);
        meter(m-212,76,424,Sky.target.hp/Sky.target.maxHp,blood);
    }
    if(Sky.target.slow>0)say(m,103,TEXT("Slowed"),20,sky,true);
    if(SharedRun()){SharedSkyHUD(w,h,box,say,meter);return;}
    FVector2D pixel;
    if(PC->ProjectWorldLocationToScreen((BlackFoot+FVector(0,0,1.6))*100,pixel,true)){
        int32 sx,sy;PC->GetViewportSize(sx,sy);
        if(sx>0&&sy>0){
            float x=pixel.X*w/sx,y=pixel.Y*h/sy;
            if(y>124&&y<h-120&&x>40&&x<w-40){
                C hue=p.locked?gold:sky;
                for(int sign:{-1,1}){
                    box(x+sign*31-2,y-8,4,16,hue);
                    box(x-8,y+sign*31-2,16,4,hue);
                }
                say(x,y+42,p.locked?TEXT("Locked"):TEXT("Line up"),16,hue,true);
            }
        }
    }
    if(p.hit>0){
        C flash(1,.09,.02,(ReduceFlashes?.11f:.36f)*p.hit);
        box(0,0,11,h,flash);box(w-11,0,11,h,flash);
    }
    if(Sky.count>1){
        int row=0;
        for(int i=0;i<Sky.count;i++)if(i!=Seat){
            const auto& ally=Sky.players[i];
            const float y=146.f+row++*47;
            box(24,y,221,42,ink);
            const FString name=PartyNames[i].IsEmpty()?FString(UTF8_TO_TCHAR(Night::roster[ally.wizard].name)):PartyNames[i];
            say(37,y+5,name,17,ally.hp>0?white:blood,false,190);
            meter(37,y+30,194,ally.hp/ally.maxHp,FlightPigment(ally.wizard),5);
        }
        if(p.hp<=0)say(m,h-137,TEXT("Your party flies on   ·   Return at the next battle"),19,gold,true);
    }
    box(24,h-111,290,86,ink);
    say(41,h-98,FString::Printf(TEXT("%s    /    %.0f HP"),UTF8_TO_TCHAR(Night::roster[Hero].name),p.hp),19,white);
    meter(41,h-68,254,p.hp/p.maxHp,blood,8);
    meter(41,h-48,254,p.mana/p.maxMana,sky,8);
    box(m-263,h-98,526,73,ink);
    for(int i=0;i<3;i++){
        const int slot=i==2?p.equipped:i;
        const float x=m+(i-1)*172;
        say(x,h-87,UTF8_TO_TCHAR(p.spell(slot).name),18,white,true,165);
        FString key=i==0?TEXT("LMB / RT"):i==1?TEXT("RMB / LB"):TEXT("MMB / RB");
        if(p.cooldown[slot]>.05f)key=FString::Printf(TEXT("%.1fs"),p.cooldown[slot]);
        say(x,h-58,key,16,p.mana<Night::spellManaCost(slot)?blood:gold,true,158);
    }
    box(w-304,h-111,280,86,ink);
    say(w-289,h-99,TEXT("WASD / Stick     Steer"),17,white);
    say(w-289,h-75,TEXT("Shift / X     Drift into turns"),17,white);
    say(w-289,h-51,TEXT("Q E / D-pad     Change spell"),17,white);
}
