// Native Adventure chapters 3 and 4. The simulation owns scoring and hit tests.
// The rear camera is locked to the arena axes during the manual-aim duel.
#include "LastDrawSimulation.inl"
FLastDraw Bout;
bool DrawHeld=false,DrawLeft=false;
int LastDrawVoice()const{return Bout.voice();}
int LastDrawMusic()const{
    if(Bout.stage>=FLastDraw::Escape||Bout.stage==FLastDraw::Smoke)return 3;
    if(Bout.boxing())return 2;
    return Bout.fighting()||Bout.stage==FLastDraw::Betrayal?1:0;
}
void BeginDraw(bool beyond){
    DrawHeld=DrawLeft=false;
    const auto& p=G.player(0);
    Bout.start(beyond,Test?113u:FPlatformTime::Cycles(),G.party[0].maxHp,p.maxMana,Night::primaryAttackAtLevel(p.characterLevel));
    G.party[0].p=Bout.player;G.party[0].dir=Bout.aim;
    G.dialogue=0;G.dragon={};G.living=G.pending=0;
    for(auto& e:G.dead)e={};
}
void DrawInput(float dt){
    using D=FLastDraw;
    D::Command cmd;
    const bool mouse=GameHeld(EKeys::LeftMouseButton);
    cmd.hold=GameHeld(EKeys::Gamepad_RightTrigger)||mouse||GameHeld(EKeys::Z);
    cmd.press=(!DrawHeld&&cmd.hold)||GameTap(EKeys::Gamepad_RightTrigger)||GameTap(EKeys::LeftMouseButton)||GameTap(EKeys::Z);
    const bool left=GameHeld(EKeys::Gamepad_LeftTrigger)||GameHeld(EKeys::RightMouseButton)||GameHeld(EKeys::X);
    cmd.left=(!DrawLeft&&left)||GameTap(EKeys::Gamepad_LeftTrigger)||GameTap(EKeys::RightMouseButton)||GameTap(EKeys::X);
    cmd.right=cmd.press;
    DrawHeld=cmd.hold;DrawLeft=left;
    cmd.move={GameHeld(EKeys::D)-GameHeld(EKeys::A)+Axis(EKeys::Gamepad_LeftX),
              GameHeld(EKeys::S)-GameHeld(EKeys::W)-Axis(EKeys::Gamepad_LeftY)};
    cmd.guard=GameTap(EKeys::Gamepad_LeftShoulder)||GameTap(EKeys::RightMouseButton)||GameTap(EKeys::X);
    cmd.infuse=GameHeld(EKeys::Gamepad_RightShoulder)||GameHeld(EKeys::C)||GameHeld(EKeys::E)||GameHeld(EKeys::MiddleMouseButton);
    cmd.skip=GameTap(EKeys::Gamepad_FaceButton_Bottom)||Tap(EKeys::Enter)||Tap(EKeys::SpaceBar);
    float dx=0,dy=0;PC->GetInputMouseDelta(dx,dy);
    const V stick={Axis(EKeys::Gamepad_RightX)*(InvertStickX?-1.f:1.f),Axis(EKeys::Gamepad_RightY)*(InvertStickY?1.f:-1.f)};
    cmd.aim=stick.length()>.24f?stick:Forward(Yaw(Bout.aim)+dx*MouseGain+(GameHeld(EKeys::Right)-GameHeld(EKeys::Left))*165.f*dt);
    if(Test==132&&Bout.stage==D::Hold)cmd.hold=Bout.age<Bout.delay+.16;
    if(Test==133&&Bout.stage==D::Puffs)cmd.press=int(Bout.age*7)!=int((Bout.age+dt)*7);
    if(Test==134&&Bout.stage==D::Tunnel)cmd.move.x=FMath::Clamp((Bout.tunnel(float(Bout.age)+dt)-Bout.player.x)/FMath::Max(.001f,7.2f*dt),-1.f,1.f);
    if(Test==138&&Bout.stage==D::Boxing){
        cmd.left=int(Bout.age*5)!=int((Bout.age+dt)*5);
        cmd.right=int(Bout.age*5+.5)!=int((Bout.age+dt)*5+.5);
    }
    // Substep low frame rates so the tunnel, charge and hit tests stay fair.
    for(float remaining=dt;remaining>0;){
        const float tick=FMath::Min(remaining,1.f/60);
        Bout.step(tick,cmd);remaining-=tick;
        cmd.skip=cmd.press=cmd.left=cmd.right=cmd.guard=false;
        if(Bout.signal!=D::None&&SoundEnabled&&SoundStage.Player){
            const TCHAR* clips[]={TEXT(""),TEXT("srift"),TEXT("xpuff"),TEXT("stoll"),TEXT("xring"),TEXT("slevel"),TEXT("shurt"),TEXT("sburst"),TEXT("scrack"),TEXT("xstrike"),TEXT("skey"),TEXT("xglove"),TEXT("stoll")};
            SoundStage.Cue(clips[int(Bout.signal)],Bout.signal==D::Jab?.25f:.43f);
        }
    }
    G.age+=dt;
    // TravelOn() starts chapter four in Escape. Advance at the smoke fade,
    // never after collecting the echoes (which would replay chapter four).
    G.won=Bout.stage==D::End||(RunChapter==3&&Bout.stage==D::Escape);
}
bool DrawHeroArm(int index,int model,int k,const FVector& armTop,const FQuat& chest,const FVector* b,float size){
    using D=FLastDraw;
    if(index!=0)return false;
    const float side=k?-1.f:1.f;
    const bool boxing=Bout.boxing()||Bout.stage==D::Smoke;
    const float jab=boxing&&Bout.hand==int(side)?FMath::Sin(PI*Bout.slam/.2f):0;
    const float draw=Bout.stage==D::Hold?1.f:Bout.stage==D::Puffs?Bout.puff:Bout.charge;
    const bool pipe=!boxing&&Bout.stage!=D::Trail&&Bout.stage!=D::Escape&&Bout.stage!=D::End;
    const float breath=FMath::Sin(Time*2.7f);
    const float raise=boxing?42+46*jab:pipe&&!k?38+21*draw:13+6*breath;
    const float fold=boxing?113-102*jab:pipe&&!k?84+16*draw:34-4*breath;
    const FQuat arm=chest*Rotary(raise,-side*13,-side*3);
    const FQuat fore=arm*Rotary(fold,-side*(boxing?14:20));
    const int j=2+2*k;
    const FVector elbow=armTop+arm.RotateVector((b[j+1]-b[j])*size);
    const FVector palm=elbow+fore.RotateVector(FVector(0,0,-.335)*size);
    Emit(Part[model][j],armTop,arm,size);
    Emit("RCuff",elbow,fore*Rotary(180),size);
    Emit(k?"RFistL":"RFistR",palm,fore,size);
    if(!k){
        WandPoint[index]=palm;
        if(pipe)Emit("RPipe",palm+FVector(0,0,.077),chest,size);
        if(jab>.7f)Emit("RHoneyRing",palm,chest*Rotary(90),.16f);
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
        const V facing=((e.wind?e.aim:d.player)-p).unit();
        DrawAster(p,facing,i?emerge:1.f,e.moving,wind,e.hit,0,0,1);
        if(i)Emit("RAmethystRing",Pos(p,.068f),FQuat::Identity,.74f);
        if(e.wind){
            Emit("RScarletRing",Pos(e.aim,.07f),FQuat::Identity,.55f+.65f*e.wind);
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
        auto& z=G.dead[i];
        if(!b.hp){z.hp=0;continue;}
        z.type=i>1?0:2;z.p=b.p;z.dir=b.dir;z.hp=b.hp;z.maxHp=i>1?68:165;
        z.hurt=b.hit;z.moving=b.walking?1:0;
        z.mind.swipeLeft=Sim::swipeWindup(z)*b.wind/.82f;
        z.casting=FMath::Max(0.f,b.swing-.3f);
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
        for(int i=0;i<=4;i++)DrawCloud(Pos(f.p-travel*(i*.21f),1.23f),radius*(1.46f-.13f*i),Time*5+i,.92f-.17f*i);
    }
    const V source=d.player+d.aim*.57f;
    DrawSmoke(source,1.52f,d.puff,1.12f);
    if(d.guard>0){
        Emit("RJadeRing",Pos(d.player,.88f),Rotary(41,Time*125),1.01f);
        Emit("RJadeRing",Pos(d.player,.88f),Rotary(41,Time*125+180),1.01f);
    }
    if(d.stage==D::Duel){
        for(int j=0;j<15;j++){
            const V p=source+d.aim*(.72f*j+.32f);
            if(FMath::Abs(p.x)>7.4f||FMath::Abs(p.z)>5.7f)break;
            Emit("RHoney",Pos(p,1.23f),Rotary(90,Yaw(d.aim)),.076f);
        }
        if(d.charge)DrawWispRing(Pos(source,1.39f),Rotary(90,Yaw(d.aim)),.49f*d.charge,Time*9,.89f);
        if(d.burst>0)DrawVision((d.spell+2)%3,Pos(d.player,2.32f),Time,.67f*FMath::Sin(d.burst*PI/1.38f));
    }
}
void DrawBout(){
    using D=FLastDraw;
    const auto& d=Bout;
    const float t=float(d.age);
    auto& hero=G.party[0];
    hero.p=d.player;hero.dir=d.aim;hero.hp=d.health;hero.hurt=d.hit;hero.moving=d.walking;hero.casting=d.puff*.31f;
    G.player(0).castMana=d.mana;
    if(!d.fighting())for(int i=0;i<4;i++)G.dead[i].hp=0;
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
        DrawAster({.089f*FMath::Sin(t*6),-.86f*fall},{0,1},1-.29f*fall,0,FMath::Sin(PI*d.reply/.2f),d.shades[0].hit,0,armed);
        for(int i=0;i<4;i++){
            const float u=gloves?FMath::SmoothStep(i<2?.7f:3.8f,i<2?2.57f:5.51f,t):1.f;
            if(u>0){
                const V p={(i%2?1:-1)*(.25f+u*1.18f),i<2?-.25f*u:.95f+.31f*u};
                Emit("RGlove",Pos(p,.09f+1.2f*(1-u)+.84f*FMath::Sin(u*PI)),Rotary(450*u,20*i,180*u),1.f);
            }
        }
        return;
    }
    const bool draw=d.stage==D::Hold&&t<d.delay;
    DrawAster(rival,{0,1},1,0,d.stage==D::Betrayal?1:0,0,0,0,d.stage==D::Plea?0:1);
    if(draw){
        Put("RFire",Pos({0,-3.04f},1.63f),FRotator(0,t*160,0),FVector(.56,.56,.81+.14*FMath::Sin(9*t)));
        Put("RFire",Pos({0,3.28f},1.5f),FRotator(0,-t*142,0),FVector(.4));
    }
    DrawSmoke({0,-2.95f},1.53f,d.shades[0].puff,1.38f);
    DrawSmoke({0,3.14f},1.47f,d.puff,1.09f);
    if(d.stage==D::Inhale||d.stage==D::Tunnel){
        const float elapsed=d.stage==D::Tunnel?t:0;
        for(int j=0;j<19;j++){
            const float offset=.42f*(j-FMath::Fmod(elapsed*8,1.f));
            const float x=d.tunnel(elapsed+offset/3.36f);
            const V p={x,3.6f-offset};
            const FQuat orientation=Rotary(90,0,t*36+12*j);
            const float size=D::Radius*(1+.041f*FMath::Sin(12*t+j));
            DrawWispRing(Pos(p,1.28f),orientation,size,t*3+j*.22f,.76f);
            for(int k=0;k<5;k++){
                const float a=j*.63f+k*1.2566f+t;
                const auto at=Pos(p,1.28f)+FVector(0,size*FMath::Cos(a),size*FMath::Sin(a));
                DrawCloud(at,.39f+.10f*FMath::Cos(a+j),t+j+k,.38f);
            }
        }
        const V active={d.tunnel(elapsed),3.6f};
        Emit(d.aligned()?"RJadeRing":"RScarletRing",Pos(active,1.28f),Rotary(90),D::Radius);
        Emit("RHoney",Pos(active,.086f),FQuat::Identity,.12f);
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
    else if(d.boxing())shot({-2.86f-.18f*glide,1.34f},1.48f,{0,.44f},1.17f,61);
    else if(d.stage==D::Tunnel||d.stage==D::Inhale)shot({0,9.5f},3.61f,{0,2.48f},1.36f,76);
    else if(d.stage==D::Smoke||d.stage==D::Escape)shot({-1.25f,2},1.8f,{0,-.91f},1.3f,56);
    else if(d.stage<=D::Smoke)shot({.83f+glide*.29f,-.74f},1.76f,{0,-3.4f},1.44f,45);
    else shot({-7,1.8f},2.63f,{0,0},1.24f,73);
}

template<typename Box,typename Say,typename Meter>
void DrawBoutHUD(float w,float h,Box& box,Say& say,Meter& meter)const{
    using D=FLastDraw;using C=FLinearColor;
    const auto& d=Bout;
    const float t=float(d.age),x=w*.5f;
    const C paper(.91f,.93f,1),gold(1,.69f,.28f),jade(.18f,.94f,.71f),red(1,.29f,.24f),shade(.012f,.014f,.035f,.89f);
    auto title=[&](const FString& label){
        box(x-239,24,478,44,shade);box(x-146,67,292,1,gold);
        say(x,32,label,24,gold,true,455);
    };
    auto subtitle=[&](const FString& text,C tone=FLinearColor::White){
        box(x-456,h-90,912,61,shade);say(x,h-74,text,24,tone,true,873);
    };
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
    const FString cast=ShortKey(GameplayKey(EKeys::Gamepad_RightTrigger))+TEXT(" / ")+ShortKey(GameplayKey(EKeys::LeftMouseButton));
    if(d.stage<=D::Smoke||d.stage==D::Split){
        title(d.memory()?TEXT("Starling College   ·   Years earlier"):TEXT("The Last Draw"));
        subtitle(d.stage==D::Split?TEXT("One soul. Three bodies!"):dialogue[int(d.stage)]);
        say(x,h-116,TEXT("Aster"),18,gold,true);
        say(w-97,36,TEXT("A / Enter   Skip"),17,paper,true);
        if(d.stage==D::Smoke)box(0,0,w,h,C(.62f,.66f,.73f,FMath::SmoothStep(4.42f,6.29f,t)));
    }else if(d.stage==D::Escape){
        box(0,0,w,h,C(.62f,.66f,.73f,1-FMath::SmoothStep(0.f,1.6f,t)));
        title(TEXT("Beyond the Veil"));
    }else if(d.stage==D::Trail||d.stage==D::End){
        const int found=(d.mask&1)+((d.mask>>1)&1)+((d.mask>>2)&1);
        title(FString::Printf(TEXT("Beyond the Veil   ·   %d / 3 echoes"),found));
        subtitle(TEXT("Move with the left stick or WASD. Gather Aster’s three echoes."));
    }else if(d.boxing()){
        title(TEXT("Lefty & Righty   ·   First to 300"));
        for(int j=0;j<2;j++){
            const float edge=j?w-334:40;
            const int count=j?d.theirs:d.punches;
            box(edge,51,294,64,shade);
            say(edge+15,60,FString::Printf(TEXT("%s   %d / 300"),j?TEXT("Aster"):TEXT("You"),count),22,paper);
            meter(edge+15,95,264,count/300.f,j?red:jade);
        }
        if(d.stage==D::Knockout)subtitle(TEXT("Knockout"),gold);
        else if(d.stage==D::BoxingMiss)subtitle(TEXT("Aster got there first. Punch to try again."),red);
        else subtitle(TEXT("Tap LT and RT or both mouse buttons to punch. Each press counts."));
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
        if(d.stage==D::Fallen){subtitle(TEXT("You fell. Press RT or click to retry this duel."),red);return;}
        if(d.stage==D::DuelReady){subtitle(cast+TEXT("    Begin the duel"),gold);return;}
        box(30,h-123,269,97,shade);
        say(44,h-111,FString::Printf(TEXT("Health   %d       Mana   %d"),int(d.health),int(d.mana)),18,paper);
        meter(44,h-81,237,d.health/d.maximum,red);
        meter(44,h-67,237,d.mana/d.capacity,C(.25f,.65f,1));
        say(44,h-53,FString::Printf(TEXT("Embers   %d    ·    %s"),d.tokens,names[d.spell]),16,gold,false,228);
        box(x-281,h-89,562,65,shade);
        say(x,h-82,TEXT("Aim with right stick or mouse    ·    Hold RT / click to draw"),18,paper,true);
        say(x,h-58,TEXT("Release to fire     ·     RB / C   Infuse     ·     LB / X   Ward"),17,gold,true);
        meter(x-246,h-34,492,d.charge,jade);
    }else{
        const TCHAR* names[]={TEXT("Hold the flame"),TEXT("Rapid puffs"),TEXT("Smoke tunnel")};
        const TCHAR* rules[]={TEXT("Hold RT or left click. Release just after Aster’s flame goes out."),
            TEXT("Tap RT or left click more than 60 times in ten seconds."),TEXT("Press RT or click. Steer left and right inside the tunnel for 16 of 18 seconds.")};
        title(FString::Printf(TEXT("%d / 3    ·    %s"),d.round+1,names[d.round]));
        if(d.stage==D::Ready)subtitle(rules[d.round]);
        else if(d.stage==D::Hold){
            const bool go=t>d.delay;
            subtitle(go?TEXT("Release now!"):TEXT("Keep holding…"),go?jade:gold);
            if(go)meter(x-406,h-43,812,1-(t-d.delay)/D::Window,jade);
        }else if(d.stage==D::Puffs){
            subtitle(FString::Printf(TEXT("You   %d      ·      %.1f s left      ·      Aster   %d"),d.taps,10.f-t,d.rivalTaps),d.taps>d.rivalTaps?jade:gold);
            meter(x-406,h-43,812,d.taps/61.f,jade);
        }else if(d.stage==D::Inhale)subtitle(TEXT("Get ready to steer with the left stick or A and D."),gold);
        else if(d.stage==D::Tunnel){
            subtitle(FString::Printf(TEXT("%.1f s inside   /   16      ·      %.1f s left"),d.inside,18-t),d.aligned()?jade:red);
            meter(x-406,h-43,812,d.inside/16.f,jade);
        }else if(d.stage==D::Miss){
            const TCHAR* reasons[]={TEXT("Try again"),TEXT("Too early. Wait for the flame to go out."),TEXT("Too late. Release sooner."),
                TEXT("You need 61 puffs to win."),TEXT("Outside the tunnel too long. Try again.")};
            subtitle(reasons[d.miss],red);
        }else if(d.stage==D::Reward)subtitle(FString::Printf(TEXT("Round won     +%d embers     ·     %d total"),d.bonus,d.tokens),gold);
    }
}

// Render the actual encounter at reproducible instants for native QA.
void DrawReview(int test){
    using D=FLastDraw;
    auto& d=Bout;
    switch(test){
        case 131:d.set(D::Bloom);d.age=1.85;break;
        case 132:d.set(D::Hold);break;
        case 133:d.round=1;d.set(D::Puffs);d.age=3.5;d.taps=24;d.rivalTaps=21;break;
        case 134:d.round=2;d.set(D::Tunnel);d.age=6.7;d.inside=6.23;d.player.x=d.tunnel(6.7f);break;
        case 135:case 137:{
            d.phase=test==137?2:1;d.banked=8;d.set(D::Duel);
            for(int j=0;j<135;j++)d.step(1.f/60,{});
            d.charge=.64f;d.summon(d.shades[0],0);break;
        }
        case 136:d.set(D::Split);d.age=1.8;break;
        case 138:d.set(D::Boxing);d.age=3.5;d.punches=16;d.theirs=8;break;
        case 139:d.set(D::Trail);break;
    }
}
