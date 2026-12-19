// Native Adventure chapters 3 and 4. The simulation owns scoring and hit tests.
// The rear camera is locked to the arena axes during the manual-aim duel.
#include "LastDrawSimulation.inl"
FLastDraw Bout;
struct FDrawControls{
    bool held=false,left=false;
    V facing{0,-1};
} BoutControls[4];
bool SharedDraw()const{return !G.online&&Bout.seats==2;}
int LastDrawVoice()const{return Bout.voice();}
int LastDrawMusic()const{
    if(Bout.stage>=FLastDraw::Escape||Bout.stage==FLastDraw::Smoke)return 3;
    if(Bout.boxing())return 2;
    return Bout.fighting()||Bout.stage==FLastDraw::Betrayal?1:0;
}
void SyncDrawActors(){
    for(int i=0;i<Bout.seats;i++){
        auto& hero=G.party[i];
        const auto& w=Bout.wizardAt(i);
        hero.p=w.player;hero.dir=w.aim;hero.hp=w.health;
        hero.hurt=Bout.boxing()?0.f:w.hit;hero.moving=w.walking;hero.casting=w.puff*.31f;
        G.player(i).castMana=w.mana;
    }
    for(int i=0;i<4;i++){
        const auto& b=Bout.minions[i];
        auto& z=G.dead[i];
        if(!b.hp){z.hp=0;continue;}
        z.type=i>1?0:2;z.p=b.p;z.dir=b.dir;z.hp=b.hp;z.maxHp=i>1?68:165;
        z.hurt=b.hit;z.moving=b.walking?1:0;
        z.mind.swipeLeft=Sim::swipeWindup(z)*b.wind/.82f;
        z.casting=FMath::Max(0.f,b.swing-.3f);
    }
}
void BeginDraw(bool beyond){
    for(auto& state:BoutControls)state={};
    const auto& p=G.player(0);
    const unsigned seed=G.online?unsigned(PartySeed):Test?113u:FPlatformTime::Cycles();
    Bout.start(beyond,seed,G.party[0].maxHp,p.maxMana,Night::primaryAttackAtLevel(p.characterLevel),G.localPlayers);
    for(int i=1;i<Bout.seats;i++)G.restoreProgress(Night::totalXPForLevel(RunChapter),0,i);
    G.dialogue=0;G.dragon={};G.living=G.pending=0;
    for(auto& e:G.dead)e={};
    SyncDrawActors();
}
FLastDraw::Command LocalDrawInput(float dt,int i){
    using D=FLastDraw;
    D::Command cmd;
    auto& state=BoutControls[i];
    const bool shared=SharedDraw();
    auto held=[&](FKey key){return shared?LocalHeld(i,key):GameHeld(key);};
    auto pressed=[&](FKey key){return shared?LocalPressed(i,key):GameTap(key);};
    auto axis=[&](FKey key){return shared?LocalAxis(i,key):Axis(key);};
    // Trigger axes and digital trigger events can arrive on adjacent frames.
    // Count only one rising edge. A complete tap between frames still counts.
    cmd.hold=held(EKeys::Gamepad_RightTrigger)||held(EKeys::LeftMouseButton)||held(EKeys::Z);
    cmd.press=!state.held&&(cmd.hold||pressed(EKeys::Gamepad_RightTrigger)||pressed(EKeys::LeftMouseButton)||pressed(EKeys::Z));
    const bool left=held(EKeys::Gamepad_LeftTrigger)||held(EKeys::RightMouseButton)||held(EKeys::X);
    cmd.left=!state.left&&(left||pressed(EKeys::Gamepad_LeftTrigger)||pressed(EKeys::RightMouseButton)||pressed(EKeys::X));
    cmd.right=cmd.press;
    state.held=cmd.hold;state.left=left;
    cmd.move={held(EKeys::D)-held(EKeys::A)+axis(EKeys::Gamepad_LeftX),
              held(EKeys::S)-held(EKeys::W)-axis(EKeys::Gamepad_LeftY)};
    cmd.guard=pressed(EKeys::Gamepad_LeftShoulder)||pressed(EKeys::RightMouseButton)||pressed(EKeys::X)||(Trackpad&&pressed(EKeys::Q));
    cmd.infuse=held(EKeys::Gamepad_RightShoulder)||held(EKeys::C)||held(EKeys::E)||held(EKeys::MiddleMouseButton);
    cmd.skip=pressed(EKeys::Gamepad_FaceButton_Bottom)||pressed(EKeys::Enter)||pressed(EKeys::SpaceBar);
    float dx=0,dy=0;
    if(!shared||LocalMouse(i))PC->GetInputMouseDelta(dx,dy);
    const V stick={axis(EKeys::Gamepad_RightX)*(InvertStickX?-1.f:1.f),axis(EKeys::Gamepad_RightY)*(InvertStickY?1.f:-1.f)};
    // Integrate local mouse deltas between relay sends. Remote replay has no
    // authority over the local cursor, even if the connection stalls.
    if(Bout.stage!=D::Duel)state.facing={0,-1};
    state.facing=stick.length()>.24f?stick.unit():Forward(Yaw(state.facing)+dx*MouseGain+(held(EKeys::Right)-held(EKeys::Left))*165.f*dt);
    cmd.aim=state.facing;
    return cmd;
}
void ApplyDrawInputs(FLastDraw::Command* cmd,float dt){
    using D=FLastDraw;
    Bout.advance(dt,cmd,[this](D::Signal cue){
        if(PartyReplay||(G.online&&PartyQueue.Num()>8)||!SoundEnabled||!SoundStage.Player)return;
        const TCHAR* clips[]={TEXT(""),TEXT("srift"),TEXT("xpuff"),TEXT("stoll"),TEXT("xring"),TEXT("slevel"),TEXT("shurt"),TEXT("sburst"),TEXT("scrack"),TEXT("xstrike"),TEXT("skey"),TEXT("xglove"),TEXT("stoll")};
        SoundStage.Cue(clips[int(cue)],cue==D::Jab?.25f:.43f);
    });
    SyncDrawActors();
    G.age+=dt;
    // TravelOn() starts chapter four in Escape. Advance at the smoke fade,
    // never after collecting the echoes (which would replay chapter four).
    G.won=Bout.finished(RunChapter==4);
}
void DrawInput(float dt){
    FLastDraw::Command cmd[4]{};
    for(int i=0;i<(SharedDraw()?2:1);i++)cmd[i]=LocalDrawInput(dt,i);
    if(Test>=130&&Test<=139)for(int i=0;i<Bout.seats;i++)DrawReviewCommand(cmd[i],i,dt);
    ApplyDrawInputs(cmd,dt);
}
Sim::PlayerInput LastDrawPartyInput(float dt=1.f/30){
    return FLastDraw::encode(LocalDrawInput(dt,Seat));
}
void LastDrawPartyStep(const Sim::PlayerInput* input,float dt){
    FLastDraw::Command cmd[4]{};
    for(int i=0;i<Bout.seats;i++)cmd[i]=FLastDraw::decode(input[i]);
    ApplyDrawInputs(cmd,dt);
}
unsigned LastDrawHash()const{return Bout.digest();}
// The strike travels in 72 ms and recovers more slowly. Match recoil to
// contact, after the windup, even when two trigger taps overlap.
static float FistDrive(float remaining){
    const float t=.2f-remaining;
    return FMath::SmoothStep(.004f,.072f,t)*(1-FMath::SmoothStep(.079f,.195f,t));
}
static float FistRecoil(float remaining){
    const float t=.2f-remaining;
    return FMath::SmoothStep(.055f,.086f,t)*(1-FMath::SmoothStep(.09f,.2f,t));
}
FQuat DrawHeroTurn(FQuat orientation,bool head,int index=0)const{
    if(!Bout.boxing()||index>=Bout.seats)return orientation;
    const auto& w=Bout.wizardAt(index);
    const float shift=FMath::Sin(Time*5.65f+index*1.7f);
    const float dodge=FMath::Sin(Time*2.825f+index*1.7f);
    const float hit=index==Bout.defender?FistRecoil(Bout.reply):0;
    const float drive=FistDrive(w.slam);
    const float twist=(Bout.theirs%2?1.f:-1.f)*hit;
    const float reach=w.hand*drive;
    if(head)return orientation*Rotary(3+6*hit+3*drive,10*reach+3*twist-3*dodge,-6*twist);
    return orientation*Rotary(-5-8*drive+11*hit+2*shift,-16*reach+9*twist+3*dodge,4*shift-4*reach);
}
bool DrawHeroArm(int index,int model,int k,const FVector& armTop,const FQuat& chest,const FVector* b,float size){
    using D=FLastDraw;
    if(index>=Bout.seats)return false;
    const auto& w=Bout.wizardAt(index);
    const float side=k?-1.f:1.f;
    const bool boxing=Bout.boxing()||Bout.stage==D::Smoke;
    const float jab=boxing&&w.hand==int(side)?FistDrive(w.slam):0;
    const float tuck=boxing&&w.hand!=int(side)?FistDrive(w.slam):0;
    const float draw=Bout.stage==D::Hold&&!w.released?1.f:Bout.stage==D::Puffs?w.puff:w.charge;
    const bool pipe=!boxing&&Bout.stage!=D::Trail&&Bout.stage!=D::Escape&&Bout.stage!=D::End;
    const float breath=FMath::Sin(Time*2.7f+index*1.4f);
    const float raise=boxing?37+68*jab+3*breath+7*side-4*tuck:pipe&&!k?38+21*draw:13+6*breath;
    const float fold=boxing?113-102*jab-4*breath+5*tuck-6*side:pipe&&!k?84+16*draw:34-4*breath;
    const FQuat arm=chest*Rotary(raise,-side*(boxing?9+4*jab:13),-side*3);
    const FQuat fore=arm*Rotary(fold,-side*(boxing?13-8*jab:20));
    const int j=2+2*k;
    const FVector elbow=armTop+arm.RotateVector((b[j+1]-b[j])*size);
    const FVector palm=elbow+fore.RotateVector(FVector(0,0,-.335)*size);
    Emit(Part[model][j],armTop,arm,size);
    Emit("RCuff",elbow,fore*Rotary(180),size);
    Emit(k?"RFistL":"RFistR",palm,fore*Rotary(-4*jab,0,side*(25*jab-12)),size);
    if(!k){
        WandPoint[index]=palm;
        if(pipe)DrawBriar(palm+chest.RotateVector(FVector(-.147,0,.093))*size,
            chest*Rotary(-6+3*breath,1.1f),size,.12f+.88f*draw);
    }
    if(boxing&&w.hand==int(side)&&w.slam>0){
        const float u=FMath::Clamp((.143f-w.slam)/.114f,0.f,1.f);
        if(u>0&&u<1){
            const FVector impact=palm+fore.RotateVector(FVector(0,0,-.079))*size;
            DrawCloud(impact,.17f+.13f*u,u*4,.26f*(1-u));
            for(int ray=0;ray<9;ray++){
                const float a=ray*2.4f+.27f*Bout.punches;
                const FVector dir(.28f*FMath::Cos(4*a),FMath::Sin(a),FMath::Cos(a));
                const auto loc=impact+dir*((.11f+u*.23f)*size);
                const auto tangent=dir.GetSafeNormal().Rotation().Quaternion();
                Put("RHoney",loc,(tangent*Rotary(90)).Rotator(),FVector(.014,.014,.083)*(1-u));
            }
        }
    }
    return true;
}
void DrawVision(int id,FVector at,float t,float size){
    if(id==0){
        Emit("RHoneyRing",at,Rotary(18,53*t),size);
        for(int j=0;j<7;j++){
            const auto spin=Rotary(18,53*t,0)*Rotary(0,300*t+51.43f*j);
            const auto centre=at+spin.RotateVector(FVector(1,0,0))*size;
            Emit("RHoney",centre,spin*Rotary(0,0,90),.28f*size);
            Emit("RPuff",centre-spin.RotateVector(FVector(0,.37,0))*size,spin,.13f*size);
        }
    }else if(id==1){
        Emit("RIceBloom",at,Rotary(10,60*t),size);
        Emit("RIceBloom",at,Rotary(70,66*t),.8f*size);
        for(int j=0;j<8;j++)Emit("RJade",at+Rotary(0,45*j+55*t).RotateVector(FVector(.78,0,.36))*size,Rotary(44,j*45+55*t),.41f*size);
    }else{
        Emit("RDoorway",at,Rotary(90,0),size);
        Emit("RAmethystRing",at,Rotary(90,0),size);
        Emit("RArmillary",at,Rotary(90,0,t*76),1.18f*size);
        Emit("RHoneyRing",at,Rotary(68,t*91),1.21f*size);
    }
}
// Radially feathered translucent smoke. Each ribbon drifts at a different
// angular velocity. The innermost contour is the actual scoring radius.
void DrawCloud(FVector at,float radius,float phase,float strength){
    if(radius<.001f)return;
    const FVector eye=(Lens->GetActorLocation()*.01-at).GetSafeNormal();
    FVector right,up;eye.FindBestAxisVectors(right,up);
    const int n=Fast?8:13;
    for(int j=0;j<=n;j++){
        const float a=j*2.f*PI/n;
        const float w=radius*(1+.14f*FMath::Sin(4*a+phase)+.17f*FMath::Cos(3*a-phase));
        const auto dir=right*FMath::Cos(a)+up*FMath::Sin(a);
        Plasma.Vertex(at,FLinearColor(.277f,.282f,.31f,strength*.66f));
        Plasma.Vertex(at+dir*(w*.53f),FLinearColor(.37f,.38f,.44f,strength*.39f));
        Plasma.Vertex(at+dir*w,FLinearColor(.54f,.57f,.61f,0));
        if(j)Plasma.Row(3);
    }
}
void DrawWispRing(FVector at,const FQuat& frame,float radius,float phase,float opacity){
    if(radius<.012f)return;
    const int n=Fast?18:31;
    for(int j=0;j<=n;j++){
        const float a=j*2*PI/n;
        const float eddy=.21f*FMath::Sin(a*3-phase)+.13f*FMath::Cos(a*5+phase*1.7f);
        const FVector axis=frame.RotateVector(FVector(FMath::Cos(a),FMath::Sin(a),0));
        const auto centre=at+frame.RotateVector(FVector(0,0,radius*eddy*.37f));
        const float edge=radius*(1+.28f*eddy);
        Plasma.Vertex(centre+axis*(edge*.74f),FLinearColor(.33f,.37f,.42f,0));
        Plasma.Vertex(centre+axis*edge,FLinearColor(.413f,.421f,.46f,opacity*(.56f+eddy)));
        Plasma.Vertex(centre+axis*(edge*(1.36f+eddy*.5f)),FLinearColor(.23f,.26f,.28f,0));
        if(j)Plasma.Row(3);
    }
}
void DrawSmoke(V p,float h,float q,float size){
    if(q<=0)return;
    const auto at=Pos(p,h+.69f*(1-q));
    DrawWispRing(at,Rotary(67,Time*66),size*(1.02f-q)*.41f,Time*6,q);
    DrawCloud(at,size*q*.48f,Time*6,.86f);
}
void DrawSmokeDuel(){
    using D=FLastDraw;
    const auto& d=Bout;
    const float t=float(d.age);
    const bool split=d.stage==D::Split;
    const float emerge=split?FMath::SmoothStep(.6f,2.44f,t):1.f;
    for(int i=0;i<d.opponents();i++){
        const auto& e=d.shades[i];
        if(!e.life)continue;
        const float wind=e.wind?1-e.wind/(d.phase==1?.92f:.72f):0;
        const V p={e.p.x*emerge,e.p.z};
        const V facing=((e.wind?e.aim:d.wizardAt(d.nearest(p)).player)-p).unit();
        DrawAster(p,facing,i?emerge:1.f,e.moving,wind,e.hit,0,0,1,0,i);
        if(i)Emit("RAmethystRing",Pos(p,.068f),FQuat::Identity,.74f);
        if(e.wind){
            for(int j=0;j<e.count;j++){
                const V delta=e.targets[j]-p;
                const int steps=FMath::Clamp(int(delta.length()*1.62f),1,19);
                for(int k=1;k<steps;k++){
                    const V mark=p+delta*((k+.55f*wind)/steps);
                    Put("RScarlet",Pos(mark,.094f),FRotator(90,Yaw(delta),0),FVector(.027,.024,.11+.097*wind));
                }
                Emit("RScarletRing",Pos(e.targets[j],.07f),FQuat::Identity,.55f+.65f*e.wind);
            }
            Emit("RScarlet",Pos(p+facing*.44f,1.54f),Rotary(0,Time*178),.29f*wind);
        }
        DrawSmoke(p+facing*.46f,1.53f,e.puff,1.17f);
        if(split){
            const auto at=Pos(p,1.16f);
            for(int j=0;j<3;j++)
                Emit("RAmethystRing",at,Rotary(76+j*26,Time*241+j*60),1.4f*FMath::Sin(PI*t/3.4f));
            if(i&&emerge>0){
                for(int k=0;k<10;k++)Emit("RJade",Pos({p.x*k*.1f,p.z},1.1f+.41f*FMath::Sin(4*t+k)),Rotary(0,Time*230),.086f);
            }
        }
    }
    for(int i=0;i<4;i++){
        const auto& b=d.minions[i];
        if(!b.hp)continue;
        if(b.age<.9f)Emit("RAmethystRing",Pos(b.p,.05f),FQuat::Identity,.96f);
        if(b.wind)Emit("RScarletRing",Pos(b.slam,.08f),FQuat::Identity,i>1?.92f:1.2f);
    }
    for(const auto& f:d.bolts)if(f.life>0){
        const V travel=f.velocity.unit();
        const auto at=Pos(f.p,1.23f);
        const auto q=Rotary(90,Yaw(travel),Time*115);
        const float radius=.16f+.32f*f.charge;
        DrawWispRing(at,q,radius,Time*7,.86f);
        Emit(f.hostile?"RScarlet":"RJade",at,q,radius*.61f);
        if(f.kind>=0)DrawVision(f.kind,at,Time,radius);
        if(f.hostile)Emit("RScarletRing",Pos(f.p,.081f),FQuat::Identity,.43f);
        for(int i=0;i<=4;i++)DrawCloud(Pos(f.p-travel*(i*.21f),1.23f),radius*(1.46f-.13f*i),Time*5+i,.92f-.17f*i);
    }
    for(int i=0;i<d.seats;i++){
        const auto& w=d.wizardAt(i);
        if(w.health<=0)continue;
        if(d.seats>1)Emit(i==Seat?"RHoneyRing":"RJadeRing",Pos(w.player,.043f),FQuat::Identity,.57f);
        const V source=w.player+w.aim*.57f;
        DrawSmoke(source,1.52f,w.puff,1.12f);
        if(w.guard>0){
            Emit("RJadeRing",Pos(w.player,.88f),Rotary(41,Time*125),1.01f);
            Emit("RJadeRing",Pos(w.player,.88f),Rotary(41,Time*125+180),1.01f);
        }
        if(d.stage==D::Duel){
            if(i==Seat||SharedDraw())for(int j=0;j<15;j++){
                const V p=source+w.aim*(.72f*j+.32f);
                if(FMath::Abs(p.x)>7.4f||FMath::Abs(p.z)>5.7f)break;
                Emit(i==Seat?"RHoney":"RJade",Pos(p,1.23f),Rotary(90,Yaw(w.aim)),.076f);
            }
            if(w.charge){
                DrawWispRing(Pos(source,1.39f),Rotary(90,Yaw(w.aim)),.49f*w.charge,Time*9,.89f);
                const auto ring=Pos(w.player,.094f);
                for(int j=0;j<16*w.charge;j++){
                    const float theta=j*2.f*PI/16;
                    Put(i==Seat?"RHoney":"RJade",ring+FVector(.71*FMath::Cos(theta),.71*FMath::Sin(theta),0),
                        FRotator(90,j*22.5f,0),FVector(.048,.051,.095));
                }
            }
            if(w.burst>0)DrawVision((w.spell+2)%3,Pos(w.player,2.32f),Time,.67f*FMath::Sin(w.burst*PI/1.38f));
        }
    }
}
void DrawBout(){
    using D=FLastDraw;
    const auto& d=Bout;
    const float t=float(d.age);
    const V rival={0,-3.4f};
    if(d.memory()){
        ReliquarySky(0);Put("RSummit",FVector::ZeroVector);
        Put("RCollege",Pos({0,-13}));
        Put("RAutumn",Pos({-2.5f,-6.5f}),FRotator::ZeroRotator,FVector(1.36));
        for(int i:{-1,1})Put("ROak",Pos({i*6.8f,-9}));
        DrawAster(rival,{0,1},1,0,d.stage>=D::Comets?.83f:0,0,0,0,d.stage==D::College?0:1);
        if(d.stage==D::College)Emit("RPipe",Pos({-.81f,-3},.43f),Rotary(0,Time*35),1.87f);
        if(d.stage==D::Spark)DrawSmoke({0,-2.8f},1.23f,1-FMath::Fmod(t,.93f),2);
        if(d.stage>=D::Comets)DrawVision(int(d.stage)-D::Comets,Pos({1.72f,-2.9f},1.86f),t,FMath::SmoothStep(.01f,1.03f,t)*.77f);
        return;
    }
    AdventureSummit(RunChapter==4);
    if(d.fighting()){DrawSmokeDuel();return;}
    if(d.stage==D::Trail||d.stage==D::End){
        for(int i=0;i<3;i++)if(!(d.mask&(1<<i)))AdventureEcho(D::traces[i],i);
        if(d.seats>1)for(int i=0;i<d.seats;i++)Emit(i==Seat?"RHoneyRing":"RJadeRing",Pos(d.wizardAt(i).player,.053f),FQuat::Identity,.53f);
        return;
    }
    if(d.stage==D::Escape||d.stage==D::Smoke){
        const float fade=FMath::SmoothStep(2.53f,d.stage==D::Smoke?6.f:4.5f,t);
        DrawAster({0,-.9f},{0,1},1-fade,0,fade,0);
        for(int j=0;j<18;j++){
            const float a=j*2.4f+t;
            const V p={FMath::Cos(a)*(.3f+j*.16f),-.9f+FMath::Sin(a)*(.3f+j*.16f)};
            DrawCloud(Pos(p,fade*2.8f+.26f*FMath::Cos(a*2)),(.061f+fade)*2.4f,14*j+t,.86f);
        }
        return;
    }
    if(d.boxing()){
        const bool gloves=d.stage==D::Gloves;
        const float armed=gloves?FMath::SmoothStep(1.2f,2.84f,t):1;
        const float fall=d.stage==D::Knockout?FMath::SmoothStep(.06f,1.4f,t):0;
        const auto& striker=d.wizardAt(d.lastPunch());
        const V now=d.wizardAt(d.defender).player.unit();
        const V next=d.wizardAt(d.rivalTarget(d.theirs+1)).player.unit();
        const float since=float(d.age)-d.theirs*.42f;
        const float pivot=d.stage==D::Boxing?FMath::SmoothStep(.19f,.41f,since):0;
        const V facing=(now*(1-pivot)+next*pivot).unit();
        if(d.seats>1){
            Emit("RHoneyRing",Pos(d.wizardAt(Seat).player,.062f),FQuat::Identity,.39f);
            if(SharedDraw())Emit("RJadeRing",Pos(d.wizardAt(1).player,.062f),FQuat::Identity,.39f);
            if(d.stage==D::Boxing&&pivot>0)Emit("RScarletRing",Pos(next*.91f,.072f),FQuat::Identity,.48f-.072f*pivot);
        }
        DrawAster({.046f*FMath::Sin(t*6),-.64f*fall},facing,1,0,FistDrive(d.reply),FistRecoil(striker.slam)*.16f,0,armed);
        for(int i=0;i<2+2*d.seats;i++){
            const float u=gloves?FMath::SmoothStep(i<2?.7f:3.8f,i<2?2.57f:5.51f,t):1.f;
            if(u>0){
                const V along=i<2?V{0,-1}:d.wizardAt(i/2-1).player.unit();
                const V p=along*((i<2?0.f:.95f)+u*(i<2?.25f:.31f))+V{-along.z,along.x}*((i%2?1:-1)*(.25f+u*1.18f));
                Emit("RGlove",Pos(p,.09f+1.2f*(1-u)+.84f*FMath::Sin(u*PI)),Rotary(450*u,20*i,180*u),1.f);
            }
        }
        return;
    }
    const bool draw=d.stage==D::Hold&&t<d.delay;
    DrawAster(rival,{0,1},1,0,d.stage==D::Betrayal?1:0,0,0,0,d.stage==D::Plea?0:1);
    if(draw){
        Put("RFire",Pos({0,-3.04f},1.63f),FRotator(0,t*160,0),FVector(.56,.56,.81+.14*FMath::Sin(9*t)));
        for(int i=0;i<d.seats;i++)Put("RFire",Pos({d.lane(i),3.28f},1.5f),FRotator(0,-t*142,0),FVector(.4));
    }
    DrawSmoke({0,-2.95f},1.53f,d.shades[0].puff,1.38f);
    for(int i=0;i<d.seats;i++){
        const auto& w=d.wizardAt(i);
        DrawSmoke(w.player+w.aim*.46f,1.47f,w.puff,1.09f);
    }
    if(d.stage==D::Inhale||d.stage==D::Tunnel){
        const float elapsed=d.stage==D::Tunnel?t:0;
        // Each online viewer sees only their own lane. Local co-op sees
        // both side by side, with independent scoring and input feedback.
        for(int i=0;i<d.seats;i++){
            if(i!=Seat&&!SharedDraw())continue;
            const float lane=d.lane(i),scale=d.scale();
            for(int j=0;j<19;j++){
                const float offset=.42f*(j-FMath::Fmod(elapsed*8,1.f));
                const float veil=FMath::SmoothStep(.03f,1.45f,offset)*(1-FMath::SmoothStep(6.1f,7.51f,offset));
                const float x=lane+scale*d.tunnel(elapsed+offset/3.36f);
                const V p={x,3.6f-offset};
                const FQuat orientation=Rotary(90,0,t*36+12*j);
                const float size=D::Radius*scale*(1+.041f*FMath::Sin(12*t+j));
                DrawWispRing(Pos(p,1.28f),orientation,size,t*3+j*.22f,.59f*veil);
                if(j%4==0)DrawWispRing(Pos(p,1.28f),orientation,size*.97f,t*5+j*.39f,.32f*veil);
                for(int k=0;k<5;k++){
                    const float a=j*.63f+k*1.2566f+t;
                    const auto at=Pos(p,1.28f)+FVector(0,size*FMath::Cos(a),size*FMath::Sin(a));
                    DrawCloud(at,(.36f+.095f*FMath::Cos(a+j))*scale,t+j+k,.264f*veil);
                }
            }
            const V active={lane+scale*d.tunnel(elapsed),3.6f};
            Emit(d.aligned(i)?"RJadeRing":"RScarletRing",Pos(active,1.28f),Rotary(90),D::Radius*scale);
            Emit("RHoney",Pos(active,.086f),FQuat::Identity,.12f);
            // A low marker follows the ring centre. Above it a point of light
            // catches the exact lateral position, even behind a broad cloak.
            const auto& self=d.wizardAt(i);
            Emit(i==Seat?"RHoney":"RJade",Pos(self.player,1.28f)-FVector(.39,0,0),FQuat::Identity,.094f);
            const float hint=elapsed+.42f;
            const V future={lane+scale*d.tunnel(hint),2.2f};
            Emit("RJade",Pos(future,.089f),FQuat::Identity,.061f);
            if(self.flash>.01f){
                const float u=1-self.flash;
                for(int ray=0;ray<11;ray++){
                    const float a=ray*(2*PI/11)+u*.71f;
                    const FVector dir(0,FMath::Cos(a),FMath::Sin(a));
                    const auto loc=Pos(active,1.28f)+dir*(D::Radius+u*.26f)*scale;
                    Emit("RJade",loc,Rotary(0,0,90-360*ray/11.f),.091f*self.flash);
                }
            }
        }
    }
}
void DrawLens(FVector& eye,FVector& target,float& fov)const{
    using D=FLastDraw;
    const auto& d=Bout;
    const float t=float(d.age);
    const float glide=ReduceMotion?0:FMath::Sin(t*.66f);
    auto shot=[&](V a,float high,V b,float look,float lens){eye=Pos(a,high);target=Pos(b,look);fov=lens;};
    if(d.memory())shot({-.66f+glide*.29f,2.44f},1.68f,{.73f,-3.4f},1.73f,55);
    else if(d.stage==D::Split)shot({2*glide,5.3f},3.8f,{0,-3.4f},1.4f,69);
    else if(d.fighting()||d.stage==D::Trail||d.stage==D::End)shot({0,9.5f},17.7f,{0,.65f},1.08f,62);
    else if(d.boxing()&&SharedDraw())shot({0,3.74f},2.58f,{0,.33f},1.28f,57);
    else if(d.boxing()&&d.seats>1){
        // Keep the local wizard in profile. Seeing over the other shoulders
        // makes a jab legible even when all four wizards attack together.
        const V mine=d.wizardAt(Seat).player.unit();
        const V across={mine.z,-mine.x};
        shot(mine*2.37f+across*(mine.x>0?2.8f:-2.8f),2.74f,mine*.34f,1.28f,57);
    }
    else if(d.boxing())shot({-2.86f-.18f*glide,1.34f},1.48f,{0,.44f},1.17f,61);
    else if(SharedDraw()&&(d.stage==D::Tunnel||d.stage==D::Inhale))shot({0,12.3f},4.91f,{0,2.35f},1.46f,84);
    else if(d.stage==D::Tunnel||d.stage==D::Inhale)shot({d.lane(Seat),9.5f},3.61f,{d.lane(Seat),2.48f},1.36f,76*d.scale()+8*(1-d.scale()));
    else if(d.stage==D::Smoke||d.stage==D::Escape)shot({-1.25f,2},1.8f,{0,-.91f},1.3f,56);
    else if(d.stage<=D::Smoke)shot({.83f+glide*.29f,-.74f},1.76f,{0,-3.4f},1.44f,45);
    else if(d.seats>1)shot({-2.03f,11.2f},4.8f,{0,1.3f},1.24f,88);
    else shot({-7,1.8f},2.63f,{0,0},1.24f,73);
}

template<typename Box,typename Say,typename Meter>
void DrawBoutHUD(float w,float h,Box& box,Say& say,Meter& meter)const{
    using D=FLastDraw;using C=FLinearColor;
    const auto& d=Bout;
    const auto& local=d.wizardAt(Seat);
    const float t=float(d.age),x=w*.5f;
    const C paper(.91f,.93f,1),gold(1,.69f,.28f),jade(.18f,.94f,.71f),red(1,.29f,.24f),shade(.012f,.014f,.035f,.89f);
    auto title=[&](const FString& label){
        box(x-239,24,478,44,shade);box(x-146,67,292,1,gold);
        say(x,32,label,24,gold,true,455);
    };
    auto subtitle=[&](const FString& text,C tone=FLinearColor::White){
        box(x-456,h-90,912,61,shade);say(x,h-74,text,24,tone,true,873);
    };
    auto member=[&](int i){
        if(!PartyNames[i].IsEmpty()&&!SharedDraw())return PartyNames[i];
        return FString(UTF8_TO_TCHAR(Night::roster[G.party[i].type].name));
    };
    if(d.seats>1&&(d.stage==D::Duel||d.stage==D::Trail)){
        int32 width=0,height=0;
        PC->GetViewportSize(width,height);
        for(int i=0;i<d.seats&&width>0&&height>0;i++){
            const auto& wizard=d.wizardAt(i);
            if(!wizard.health)continue;
            FVector2D px;
            if(!PC->ProjectWorldLocationToScreen(Pos(wizard.player,2.47f)*100,px,true))continue;
            const float left=float(px.X)*w/width,top=float(px.Y)*h/height-14;
            if(top<88||top>h-123||left<62||left>w-62)continue;
            box(left-54,top,108,21,shade);
            say(left,top+2,member(i),15,i==Seat?gold:jade,true,98);
            meter(left-54,top+21,108,wizard.health/wizard.maximum,red,3);
        }
    }
    if(d.seats>1&&d.stage>D::Smoke&&d.stage!=D::Escape&&d.stage!=D::Split&&
        !(SharedDraw()&&(d.fighting()||d.stage==D::Trail))){
        float y=d.boxing()?132.f:96.f;
        for(int i=0;i<d.seats;i++){
            const auto& mate=d.wizardAt(i);
            const FString name=member(i);
            const FString stamp=d.stage==D::Ready?mate.ready?TEXT("Ready"):TEXT("…"):
                d.stage==D::Hold?mate.released?TEXT("Clear"):TEXT("Hold"):
                d.stage==D::Puffs?FString::Printf(TEXT("%d puffs"),mate.taps):
                d.stage==D::Tunnel?FString::Printf(TEXT("%.1f s"),mate.inside):
                d.boxing()?FString::Printf(TEXT("%d hits"),mate.landed):
                d.fighting()?FString::Printf(TEXT("%d HP"),int(mate.health)):
                FString::Printf(TEXT("%d embers"),mate.tokens);
            const float start=SharedDraw()&&i?w-239:30;
            box(start,y,209,30,shade);
            say(start+10,y+4,name,16,i==Seat?gold:SharedDraw()?jade:paper,false,107);
            say(start+122,y+5,stamp,15,mate.health>0?jade:red,false,81);
            if(!SharedDraw())y+=33;
        }
    }
    const TCHAR* dialogue[]={
        TEXT("Wait! Spare my life. One last contest, by the old college rules."),
        TEXT("A wizard’s pipe. Hold the spell longer than I do, then let go before it turns on you."),
        TEXT("I found it under the rowan at Starling College. My golden years."),
        TEXT("One puff, and I could see the shape of every spell."),
        TEXT("First came the Crown of Comets."),TEXT("Then the Bloom of Glass."),
        TEXT("And the one they expelled me for. The Hollow Sun."),
        TEXT("You won. I promised you a contest. I never promised to fight fair."),
        TEXT("I may be out of magic. But let me introduce you to Lefty and Righty!"),
        TEXT("You can’t catch smoke. I’ll see you beyond the veil.")
    };
    const auto key=[&](FKey keyboard,FKey pad){
        if(!SharedDraw())return KeyPair(keyboard,pad);
        auto local=[&](int i){return ShortKey(LocalMouse(i)?GameplayKey(keyboard):PadBinding(i,pad));};
        const auto a=local(0),b=local(1);
        return a==b?a:a+TEXT(" / ")+b;
    };
    const FString cast=key(EKeys::LeftMouseButton,EKeys::Gamepad_RightTrigger);
    if(d.stage<=D::Smoke||d.stage==D::Split){
        title(d.memory()?TEXT("Starling College   ·   Years earlier"):TEXT("The Last Draw"));
        subtitle(d.stage==D::Split?TEXT("One soul. Three bodies!"):dialogue[int(d.stage)]);
        say(x,h-116,TEXT("Aster"),18,gold,true);
        say(w-97,36,key(EKeys::Enter,EKeys::Gamepad_FaceButton_Bottom)+TEXT("    Skip"),17,paper,true,177);
        if(d.stage==D::Smoke)box(0,0,w,h,C(.62f,.66f,.73f,FMath::SmoothStep(4.42f,6.29f,t)));
    }else if(d.stage==D::Escape){
        box(0,0,w,h,C(.62f,.66f,.73f,1-FMath::SmoothStep(0.f,1.6f,t)));
        title(TEXT("Beyond the Veil"));
    }else if(d.stage==D::Trail||d.stage==D::End){
        const int found=(d.mask&1)+((d.mask>>1)&1)+((d.mask>>2)&1);
        title(FString::Printf(TEXT("Beyond the Veil   ·   %d / 3 echoes"),found));
        subtitle(TEXT("Gather Aster’s three echoes with the left stick or ")+SkySteer()+TEXT("."));
    }else if(d.boxing()){
        title(TEXT("Lefty & Righty   ·   First to 300"));
        for(int j=0;j<2;j++){
            const float edge=j?w-334:40;
            const int count=j?d.theirs:d.punches;
            box(edge,51,294,64,shade);
            say(edge+15,60,FString::Printf(TEXT("%s   %d / 300"),j?TEXT("Aster"):d.seats>1?TEXT("Party"):TEXT("You"),count),22,paper);
            meter(edge+15,95,264,count/300.f,j?red:jade);
        }
        if(d.stage==D::Knockout)subtitle(TEXT("Knockout"),gold);
        else if(d.stage==D::BoxingMiss)subtitle(TEXT("Aster got there first. Punch to try again."),red);
        else subtitle(key(EKeys::RightMouseButton,EKeys::Gamepad_LeftTrigger)+TEXT("   Left punch       ")+cast+TEXT("   Right punch       Every press counts"));
    }else if(d.fighting()){
        const TCHAR* names[]={TEXT("Crown of Comets"),TEXT("Bloom of Glass"),TEXT("The Hollow Sun")};
        const int count=d.opponents();
        for(int j=0;j<count;j++){
            const float left=x+(j-(count-1)*.5f)*296-139;
            const auto& e=d.shades[j];
            box(left,25,278,53,shade);
            say(left+139,31,FString::Printf(TEXT("%s   %d"),j?TEXT("Shadow"):TEXT("Aster"),int(e.life)),18,paper,true);
            meter(left+12,60,254,e.life/e.max,j?gold:red);
        }
        if(d.stage==D::Fallen){subtitle(cast+TEXT("    Retry the duel"),red);return;}
        if(d.stage==D::DuelReady){subtitle(cast+TEXT("    Begin the duel"),gold);return;}
        if(!SharedDraw()&&local.health<=0){
            subtitle(TEXT("Watching your party. Rejoin at the next phase."),gold);
            return;
        }
        for(int i=0;i<d.seats;i++){
            if(i!=Seat&&!SharedDraw())continue;
            const auto& caster=d.wizardAt(i);
            const float left=i==Seat?30:w-299;
            const auto tone=i==Seat?gold:jade;
            box(left,h-131,269,105,shade);
            say(left+14,h-123,FString::Printf(TEXT("%s   ·   %d HP     %d MP"),*member(i),int(caster.health),int(caster.mana)),18,tone,false,236);
            meter(left+14,h-96,237,caster.health/caster.maximum,red);
            meter(left+14,h-83,237,caster.mana/caster.capacity,C(.25f,.65f,1));
            if(caster.health>0){
                say(left+14,h-70,FString::Printf(TEXT("Embers   %d    ·    %s"),caster.tokens,names[caster.spell]),16,paper,false,238);
                meter(left+14,h-43,237,caster.charge,tone);
            }else say(left+14,h-68,TEXT("Rejoin at the next phase"),16,red);
        }
        box(x-281,h-89,562,65,shade);
        say(x,h-82,TEXT("Aim with right stick or mouse    ·    Hold ")+cast+TEXT(" to draw"),18,paper,true,545);
        say(x,h-58,TEXT("Release to fire    ·    ")+key(Trackpad?EKeys::E:EKeys::C,EKeys::Gamepad_RightShoulder)+
            TEXT("   Infuse    ·    ")+key(Trackpad?EKeys::Q:EKeys::X,EKeys::Gamepad_LeftShoulder)+TEXT("   Ward"),17,gold,true,545);

    }else{
        const TCHAR* names[]={TEXT("Hold the flame"),TEXT("Rapid puffs"),TEXT("Smoke tunnel")};
        const FString rules[]={TEXT("Hold ")+cast+TEXT(". Release just after Aster’s flame goes out."),
            TEXT("Tap ")+cast+TEXT(" more than 60 times in ten seconds."),
            TEXT("Press ")+cast+TEXT(". Stay inside the smoke tunnel for 16 of 18 seconds.")};
        title(FString::Printf(TEXT("%d / 3    ·    %s"),d.round+1,names[d.round]));
        if(d.stage==D::Ready&&local.ready&&!SharedDraw())subtitle(!d.round?TEXT("Keep holding while the others get ready."):TEXT("Ready. Waiting for the party…"),gold);
        else if(d.stage==D::Ready)subtitle(rules[d.round]);
        else if(d.stage==D::Hold){
            const bool go=t>d.delay;
            if(local.released&&!SharedDraw()){subtitle(TEXT("Good timing. Waiting for the others…"),jade);return;}
            subtitle(go?TEXT("Release now!"):TEXT("Keep holding…"),go?jade:gold);
            if(go)meter(x-406,h-43,812,1-(t-d.delay)/D::Window,jade);
        }else if(d.stage==D::Puffs){
            const int score=SharedDraw()?FMath::Max(local.taps,d.wizardAt(1).taps):local.taps;
            subtitle(FString::Printf(TEXT("%s   %d      ·      %.1f s left      ·      Aster   %d"),SharedDraw()?TEXT("Best"):TEXT("You"),score,10.f-t,d.rivalTaps),score>d.rivalTaps?jade:gold);
            meter(x-406,h-43,812,score/61.f,jade);
        }else if(d.stage==D::Inhale)subtitle(TEXT("Steer with the left stick or ")+KeyPair(EKeys::A,EKeys::D)+TEXT("."),gold);
        else if(d.stage==D::Tunnel){
            if(SharedDraw()){
                for(int i=0;i<2;i++){
                    const float middle=(i?.75f:.25f)*w;
                    const auto& runner=d.wizardAt(i);
                    box(middle-183,h-90,366,61,shade);
                    say(middle,h-80,FString::Printf(TEXT("%s    %.1f / 16 s    ·    %.1f s left"),*member(i),runner.inside,18-t),20,d.aligned(i)?jade:red,true,345);
                    meter(middle-156,h-46,312,runner.inside/16.f,i?jade:gold);
                }
            }else{
                subtitle(FString::Printf(TEXT("%.1f s inside   /   16      ·      %.1f s left"),local.inside,18-t),d.aligned(Seat)?jade:red);
                meter(x-406,h-43,812,local.inside/16.f,jade);
            }
        }else if(d.stage==D::Miss){
            const TCHAR* reasons[]={TEXT("Try again"),TEXT("Too early. Wait for the flame to go out."),TEXT("Too late. Release sooner."),
                TEXT("You need 61 puffs to win."),TEXT("Outside the tunnel too long. Try again.")};
            subtitle(reasons[d.miss],red);
        }else if(d.stage==D::Reward&&SharedDraw()){
            subtitle(FString::Printf(TEXT("Round won    ·    %s +%d embers    ·    %s +%d embers"),*member(0),local.bonus,*member(1),d.wizardAt(1).bonus),gold);
        }else if(d.stage==D::Reward)subtitle(FString::Printf(TEXT("Round won     +%d embers     ·     %d total"),local.bonus,local.tokens),gold);
    }
}

// Render the actual encounter at reproducible instants for native QA.
void DrawReviewCommand(FLastDraw::Command& cmd,int i,float dt)const{
    using D=FLastDraw;
    const auto& w=Bout.wizardAt(i);
    const float t=float(Bout.age);
    if(Test==132&&Bout.stage==D::Hold)cmd.hold=t<Bout.delay+.16f+.082f*i;
    if(Test==133&&Bout.stage==D::Puffs)cmd.press=int(t*(7+i))!=int((t+dt)*(7+i));
    if(Test==134&&Bout.stage==D::Tunnel){
        const float offset=Bout.lane(i)+Bout.tunnel(t+dt)*Bout.scale()-w.player.x;
        cmd.move.x=FMath::Clamp(offset/FMath::Max(.001f,7.2f*dt*Bout.scale()),-1.f,1.f);
    }
    if(Test==138&&Bout.stage==D::Boxing){
        const float t0=t*5+i*.173f;
        cmd.left=int(t0)!=int(t0+dt*5);
        cmd.right=int(t0+.5f)!=int(t0+dt*5+.5f);
    }
    if((Test==135||Test==137)&&Bout.stage==D::Duel&&Bout.seats>1){
        cmd.hold=FMath::Fmod(t+.41f*i,2.3f)<1.81f;
        cmd.aim=(Bout.shades[i%Bout.opponents()].p-w.player).unit();
        cmd.move={.53f*FMath::Cos(t*2+i),-.22f};
    }
}
void DrawReview(int test){
    using D=FLastDraw;
    auto& d=Bout;
    int seats=0;
    if(!G.online&&FParse::Value(FCommandLine::Get(),TEXT("DrawReviewSeats="),seats)&&seats>=2&&seats<=4){
        G.localPlayers=seats;
        for(int i=0;i<seats;i++){
            G.prepareHuman(i,(Hero+i)%4);
            G.restoreProgress(Night::totalXPForLevel(RunChapter),0,i);
            PartyNames[i]=UTF8_TO_TCHAR(Night::roster[G.party[i].type].name);
        }
        BeginDraw(RunChapter==4);
    }
    if(test>=132&&test<=134)d.set(D::Ready);
    switch(test){
        case 131:d.set(D::Bloom);d.age=1.85;break;
        case 132:d.set(D::Hold);break;
        case 133:d.round=1;d.set(D::Puffs);d.age=3.5;d.rivalTaps=21;
            for(int i=0;i<d.seats;i++)d.wizardAt(i).taps=24+3*i;
            break;
        case 134:d.round=2;d.set(D::Tunnel);d.age=6.7;
            for(int i=0;i<d.seats;i++){
                auto& w=d.wizardAt(i);w.inside=6.23f-.13f*i;w.player.x=d.lane(i)+d.scale()*d.tunnel(6.7f);
            }
            break;
        case 135:case 137:{
            d.phase=test==137?2:1;
            for(int i=0;i<d.seats;i++)d.wizardAt(i).banked=8-i;
            d.set(D::Duel);
            for(int j=0;j<135;j++)d.step(1.f/60,{});
            d.charge=.64f;d.summon(d.shades[0],0);break;
        }
        case 136:d.set(D::Split);d.age=1.8;break;
        case 138:
            d.set(D::Boxing);d.age=3.5;d.punches=16;d.theirs=8;
            for(int i=0;i<d.punches;i++)++d.wizardAt(i%d.seats).landed;
            break;
        case 139:d.set(D::Trail);break;
    }
    SyncDrawActors();
}
