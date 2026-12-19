#include "Solstice.inl"
// The Starling Road, Drowned Reliquary and Last Draw share a Blender art bank.
// All positions in this file are metres. Do not scale simulated attack radii.
void LoadAdventureArt(){
    if(Batches.Contains(TEXT("RMeadow")))return;
    auto* portrait=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_Portrait.M_Portrait"));
    auto* grain=LoadObject<UTexture2D>(nullptr,TEXT("/Game/Rime/Sleet.Sleet"));
    // The bank format allows seven portrait slots. Bind private dyes just for
    // static mesh creation. Other banks retain their own original materials.
    UMaterialInterface* previous[]={Portraits[5],Portraits[6]};
    for(int j=0;j<2;++j){
        auto* dye=FImageUtils::ImportFileAsTexture2D(DataDir()/(j?TEXT("aster.jpg"):TEXT("adventure-creatures.jpg")));
        auto* ink=portrait&&dye?UMaterialInstanceDynamic::Create(portrait,Root):nullptr;
        if(ink){
            ink->SetTextureParameterValue(TEXT("Dye"),dye);
            if(grain)ink->SetTextureParameterValue(TEXT("Grain"),grain);
            Portraits[5+j]=ink;
        }else Portraits[5+j]=Fin[0];
    }
    Bank(TEXT("reliquary"));
    for(const auto* item:{"RVaultFloor","RBrick","RColumn","RCrags","RSummit","RMeadow","RArc","RSarcophagus","RBrazier"}){
        if(auto* batch=Batches.Find(FName(item))){
            const int finish=FCStringAnsi::Strcmp(item,"RMeadow")==0?5:6;
            if(Fin[finish])batch->Component->SetMaterial(0,Fin[finish]);
        }
    }
    Portraits[5]=previous[0];Portraits[6]=previous[1];
    LoadSolstice();
}
float AdventureHeight(Night::V p) const{
    if(!G.meadowActive)return 0;
    // Identical to hill() in reliquary_landscape.py.
    return .29f*FMath::Sin(.223f*p.x+.123f*p.z)+.16f*FMath::Cos(.363f*p.z-.087f*p.x)+.075f*FMath::Sin(.51f*p.x-.3f*p.z);
}
bool AdventureFoe(int slot)const{
    return G.dead[slot].type==3||G.dead[slot].type==4;
}
void ReliquaryReview(){
    if(G.meadowActive){
        const bool brook=FParse::Param(FCommandLine::Get(),TEXT("BrookReview"));
        if(brook||FParse::Param(FCommandLine::Get(),TEXT("LanternReview"))){
            G.invulnerable=40;
            G.meadowOpened=G.opened=brook?3:7;
            G.rebuildMap();
            G.beginMeadowStage(brook?2:3);
            G.party[0].p=brook?V{5.4f,-11.37f}:V{15,12.6f};
            G.party[0].dir=brook?V{.91f,.4f}.unit():V{0,1};
            Bearing=Yaw(G.party[0].dir);Look=brook?-19:-4;First=false;
            G.pending=G.living=0;G.clueGiven=G.meadowStarted=true;
            if(brook)G.mana=Night::meadowArena.seals[2].cost;
        }
        return;
    }
    int hall=0;
    if(FParse::Value(FCommandLine::Get(),TEXT("HallReview="),hall)&&hall>=1&&hall<=5){
        const auto bay=VaultBay(hall);
        G.opened=(1<<hall)-1;
        G.rebuildMap();G.enterChapter(hall);
        G.party[0].p=bay.centre;
        if(hall==5)G.party[0].p.z=8.2f;
        if(hall==4)G.party[0].p.z=-9.1f;
        G.party[0].dir={0,bay.centre.z>0?1.f:-1.f};
        Bearing=Yaw(G.party[0].dir);Look=-3;First=false;
        G.pending=G.living=0;G.invulnerable=40;G.clueGiven=true;G.awaitingRoom=false;
        return;
    }
    const bool draught=FParse::Param(FCommandLine::Get(),TEXT("DraughtReview"));
    if(draught||FParse::Param(FCommandLine::Get(),TEXT("CrownReview"))){
        G.opened=31;G.rebuildMap();G.enterChapter(5);
        G.party[0].p=G.dragon.p+V{0,-7.42f};G.party[0].dir={0,1};
        G.awaitingRoom=false;G.pending=G.living=0;Bearing=180;First=false;
        G.beginPotion();
        if(draught){G.advancePotion(1.54f);return;}
        G.advancePotion(6.75f);G.mirrorActive=15;
        G.dragonPhase(3,30);G.invulnerable=30;
        return;
    }
    if(!FParse::Param(FCommandLine::Get(),TEXT("Bestiary")))return;
    for(auto& foe:G.dead)foe={};
    G.pending=0;G.living=0;G.invulnerable=40;
    G.party[0].p={0,11};G.party[0].dir={0,-1};Bearing=0;Look=-4;First=false;
    G.addDead({-1.96f,7.2f},3);G.addDead({1.91f,7.1f},4);
    for(int i=0;i<2;i++){
        G.dead[i].dir=(G.party[0].p-G.dead[i].p).unit();
        G.dead[i].speed=.29f;
    }
}
struct FReliquaryBone{const char* Part;int Parent;FVector Rest;};
struct FReliquaryPose{
    FVector At[18];
    FQuat Rotation[18];
    FRotator Bend[18];
    FReliquaryPose(){for(auto& r:Bend)r=FRotator::ZeroRotator;}
};
template<int N> void ReliquaryPose(FReliquaryPose& pose,const FReliquaryBone (&bones)[N],
                                   FVector origin,float face,float size,bool fists=false,bool solveFeet=false,bool phial=false){
    static_assert(N<=18);
    const auto q=Rotary(0,face);
    for(int j=0;j<N;j++){
        const int parent=bones[j].Parent;
        const FQuat orientation=parent<0?q:pose.Rotation[parent];
        pose.Rotation[j]=orientation*pose.Bend[j].Quaternion();
        pose.At[j]=parent<0?origin+q.RotateVector(bones[j].Rest)*size:
            pose.At[parent]+orientation.RotateVector(bones[j].Rest-bones[parent].Rest)*size;
        if(solveFeet||(phial&&(j==12||j==13||j==15||j==16)))continue;
        if(fists&&j>=14&&j<=16){
            if(j!=16&&InDraw()&&Bout.stage==FLastDraw::Gloves&&FSmokeMotion::tossAge(Bout,-1,j-14)<0)
                WornGlove(0,j-14,pose.At[j],pose.Rotation[j],size);
            else if(j!=16)Emit(j==14?"RFistR":"RFistL",pose.At[j],pose.Rotation[j],size);
        }else if(*bones[j].Part)Emit(bones[j].Part,pose.At[j],pose.Rotation[j],size);
    }
}
#include "ReliquaryMotion.inl"
FReliquaryMotion FoeMotion[Night::MaxDead],RivalMotion[3];

// One analytical two-link chain for paws, boots and the drinking hand.
// Clamp the reachable arc so fast movement cannot stretch or invert a limb.
static void ReliquaryReach(FReliquaryPose& pose,int base,int hinge,int tip,const FQuat& frame,
                            FVector sourceA,FVector sourceB,FVector want,FVector pole){
        const double first=sourceA.Size(),second=sourceB.Size();
        const auto hip=pose.At[base];
        const FVector axis=(want-hip).GetSafeNormal();
        const double span=FMath::Clamp((want-hip).Size(),FMath::Abs(first-second)+.001,first+second-.0001);
        const double along=(first*first+span*span-second*second)/(2*span);
        const double radius=FMath::Sqrt(FMath::Max(0.,first*first-along*along));
        const auto bent=hip+axis*along+(pole-axis*(pole|axis)).GetSafeNormal()*radius;
        const auto sole=hip+axis*span;
        pose.At[hinge]=bent;
        pose.At[tip]=sole;
        pose.Rotation[base]=FQuat::FindBetweenNormals(frame.RotateVector(sourceA).GetSafeNormal(),(bent-hip).GetSafeNormal())*frame;
        pose.Rotation[hinge]=FQuat::FindBetweenNormals(frame.RotateVector(sourceB).GetSafeNormal(),(sole-bent).GetSafeNormal())*frame;
}

// Solve a knee in its anatomical plane, then keep the paw parallel to the
// floor regardless of shoulder roll. The tip is a real pivot in the bank.
template<int N> void ReliquaryFeet(FReliquaryPose& pose,const FReliquaryBone (&bones)[N],
                                    const FReliquaryMotion& m,V ground,float run,float pounce){
    constexpr bool dog=N==17;
    const auto frame=Rotary(0,m.yaw);
    const auto forward=frame.GetForwardVector(),side=frame.GetRightVector();
    const auto centre=Pos(ground);
    for(int limb=0;limb<(dog?4:2);limb++){
        const int thigh=dog?5+3*limb:4+4*limb,knee=thigh+1,paw=dog?thigh+2:10+limb;
        const bool fore=dog&&limb>=2;
        const float sign=limb%2?-1.f:1.f;
        const auto step=m.plant(((limb%2==0)==fore)?.5f:0.f,dog?1.24f:1.18f,dog?.133f:.17f);
        const auto foot=bones[paw].Rest;
        const float ahead=step.offset*run;
        const float swing=FMath::Clamp(m.drive+sign*m.turn*.58f,-1.f,1.f);
        FVector want=centre+forward*(foot.X+ahead*swing+pounce*(fore?.21f:.052f))+
            side*(foot.Y+.62f*ahead*m.slide);
        const V at={float(want.Y),float(-want.X)};
        want.Z=AdventureHeight(at)+foot.Z-(dog?.007f:.022f)+step.up*run+
            pounce*(fore?.145f:0.f);
        const auto sourceA=bones[knee].Rest-bones[thigh].Rest;
        const auto sourceB=bones[paw].Rest-bones[knee].Rest;
        const auto pole=forward*(fore?-1:1)+side*(sign*.088f);
        ReliquaryReach(pose,thigh,knee,paw,frame,sourceA,sourceB,want,pole);
        pose.Rotation[paw]=frame*Rotary(step.roll*run+(fore?18*pounce:0),0);
    }
    for(int j=0;j<N;j++)if(*bones[j].Part)Emit(bones[j].Part,pose.At[j],pose.Rotation[j],1.f);
}
void DrawReliquaryFoe(int slot){
    #include "AdventureBind.inl"
    (void)AsterBind;(void)AsterOrbits;
    const auto& a=G.dead[slot];
    const bool hound=a.type==3;
    auto& motion=FoeMotion[slot];
    const float shove=FMath::Clamp(a.mind.shoveLeft/Sim::ShoveTime,0.f,1.f);
    const float stun=FMath::SmoothStep(0.f,.18f,a.stun);
    motion.tick(a.type,slot,Time,a.p,Yaw(a.dir),a.moving,a.hurt,shove);
    const float strike=FMath::Clamp(a.casting/Sim::SwipeRecovery,0.f,1.f);
    const float wind=a.mind.swipeLeft>0?1-FMath::Clamp(a.mind.swipeLeft/Sim::swipeWindup(a),0.f,1.f):0;
    // Start extension before the hit tick, then let the recoil continue
    // through the opening in which a player can punish a miss.
    const float bite=FMath::SmoothStep(.72f,1.f,wind)+FMath::SmoothStep(.11f,.95f,strike);
    const float brace=FMath::SmoothStep(0.f,.64f,wind)*(1-bite);
    const float run=FMath::Min(1.f,motion.pace*1.57f+FMath::Abs(motion.turn)*.51f)*(1-.75f*strike)*(1-shove);
    const float phase=motion.phase*2.f*PI;
    const float wave=FMath::Sin(phase)*run,load=FMath::Cos(phase*2)*run;
    const float hurt=FMath::Clamp(motion.hit*10.f,-.36f,1.f);
    const float pain=hurt*motion.angle;
    const float look=FMath::Sin(2.3f*Time+slot),turn=motion.turn;
    const float lead=FMath::Clamp(float(FReliquaryMotion::difference(Yaw(a.dir),motion.yaw)),-34.f,34.f);
    FReliquaryPose pose;
    auto& r=pose.Bend;
    const auto frame=Rotary(0,motion.yaw);
    const FVector forward=frame.GetForwardVector();
    const float drop=(hound?.045f:.027f)+run*(hound?.061f:.054f)+brace*.07f+stun*.069f+hurt*.026f;
    const FVector base=Pos(a.p,(hound?.028f:.025f)*load-drop)+forward*(bite*.157f-.064f*brace-hurt*.039f)
        +frame.GetRightVector()*(hound?.013f:.044f)*wave;
    if(hound){
        r[0]=FRotator(load*3-8*brace+7*bite-6*stun+8*shove-motion.lean*3,0,2*wave+pain*9-6*turn);
        r[1]=FRotator(2*look+12*brace-13*bite+8*hurt-16*stun+9*shove,lead+3*look-8*pain,4*turn-7*pain);
        r[2]=FRotator(-6-27*brace-24*FMath::Sin(bite*PI)+4*look-7*shove,0,0);
        r[3]=FRotator(7*look+6*load+motion.flap.x*.37f,14*wave+10*look+motion.tail.x,0);
        r[4]=FRotator(-3*look,15*FMath::Sin(phase-.7f)*run+motion.twist.x,0);
        ReliquaryPose(pose,HoundBind,base,motion.yaw,1.f,false,true);
        ReliquaryFeet(pose,HoundBind,motion,a.p,run,bite);
    }else{
        const float active=a.mind.combo?-1.f:1.f;
        r[0]=FRotator(2*load-9*bite+6*hurt+12*shove-9*stun-motion.lean*4,
            5*wave+active*(22*brace-26*bite)+9*pain,4*wave-4*turn+5*pain);
        r[1]=FRotator(2*look+7*hurt-19*stun,lead+4*look-11*brace*active,3*look-9*pain);
        for(int arm=0;arm<2;arm++){
            const int j=2+4*arm;
            const float side=arm?-1.f:1.f;
            const bool attackArm=side==active;
            r[j]=FRotator(-wave*side*26+(attackArm?92:19)*bite+(attackArm?92:8)*brace+27*shove+12*hurt,
                -side*(23*brace-8*bite),side*(7+18*brace+9*stun)+11*pain);
            r[j+1].Pitch=16+17*FMath::Max(0.f,wave*side)+(attackArm?68:16)*brace+9*bite+11*shove;
        }
        ReliquaryPose(pose,SentinelBind,base,motion.yaw,1.f,false,true);
        ReliquaryFeet(pose,SentinelBind,motion,a.p,run,0);
    }
    EnemyCrown[slot]=pose.At[1]+FVector(0,0,hound?.39:.58);
    for(int j:{-1,1}){
        const FVector eye=pose.At[1]+pose.Rotation[1].RotateVector(hound?FVector(.178,.148*j,.122):FVector(.151,.071*j,.13));
        Put(brace>0?"RScarlet":"RJade",eye,FRotator(90,0,0),FVector(.010,.016,.009)*(1+brace*.7f));
    }
}
FVector AsterSpark{};
float AsterSampleTime=-1.f,AsterJaw=0,AsterWord=0;
float AsterSpeaking(){
    // Only the central Aster samples the voice. Reuse it for the two echoes
    // and ease the jaw shut across syllable gaps rather than snapping it.
    const bool inFlight=InSky()&&(Sky.stage==Night::Stormflight::Summon||
        (Sky.stage==Night::Stormflight::Summit&&Sky.age>=1.85f&&Sky.age<5.15f));
    const bool speaking=InDraw()?true:InSky()?inFlight:G.dialogue&&G.dialogue!=2&&G.dialogue!=5;
    if(AsterSampleTime!=Time){
        const float dt=FMath::Clamp(Time-AsterSampleTime,0.f,.1f);
        if(Time<AsterSampleTime)AsterJaw=AsterWord=0.f;
        AsterSampleTime=Time;
        const float voice=speaking?LiveVoice():0.f;
        AsterJaw=FMath::FInterpTo(AsterJaw,voice,dt,voice>AsterJaw?31.f:15.f);
        AsterWord=FMath::FInterpTo(AsterWord,AsterJaw,dt,6.f);
    }
    return AsterJaw;
}
FVector RivalBowl=FVector::ZeroVector;
void DrawBriar(FVector lip,FQuat facing,float size,float heat,float blow,bool rival){
    // Bank data swaps Blender X and Y. The pipe stem runs down Blender X,
    // but the grip, coals and smoke emitter use UE local forward.
    const auto stem=facing*Rotary(0,-90);
    const FVector bowl=lip+facing.RotateVector(FVector(.22,0,.067))*size;
    if(rival)RivalBowl=bowl;
    Emit("RPipe",lip,stem,size);
    if(heat>.01f){
        Emit("RCoal",lip,stem,size);
        const bool focus=rival&&Bout.stage==FLastDraw::Hold;
        const float pulse=.94f+(ReduceFlashes?0.f:.06f*FMath::Cos(14*Time));
        const float h=(focus?.155f:.088f)*heat*pulse*size;
        // Three tapered tongues. Twist each tip around the ember without
        // letting a large opaque fire mesh mask the performer's eyes.
        for(int strand=-1;strand<=1;strand++){
            const float flame=h*(strand?.68f:1.f);
            const float bias=strand*.021f;
            for(int j=0;j<=11;j++){
                const float u=j/11.f;
                const float wave=FMath::Sin(Time*8+strand*2-u*6);
                const auto high=bowl+FVector(.011*wave*u,bias*size+.095*wave*u*flame,u*flame);
                const auto radius=FVector(0,(.21+.082*FMath::Sin(PI*u))*(1-u)*flame,0);
                const FLinearColor shell(1,.096f,.019f,0);
                Plasma.Vertex(high-radius,shell);
                Plasma.Vertex(high,FLinearColor(1,.48f-.34f*u,.081f-.055f*u,.92f*(1-.54f*u)));
                Plasma.Vertex(high+radius,shell);
                if(j)Plasma.Row(3);
            }
        }
        if(!Fast&&heat>.22f){
            for(int j=0;j<8;j++){
                const float u=FMath::Fmod(Time*1.47f+j*.125f,1.f);
                const FVector mist=bowl+FVector(.056*u*FMath::Cos(10*u+Time),.056*u*FMath::Sin(10*u+Time),u*.39)*size;
                DrawCloud(mist,(.04f+.08f*u)*size,Time*3+j,.34f*heat*(1-u));
            }
        }
    }
    if(blow>0){
        const float u=1-blow;
        const float r=(.035f+.22f*u)*size;
        const auto out=lip+facing.RotateVector(FVector(.11+.76*u,0,.36*u*u))*size;
        const auto plane=facing*Rotary(90+25*u);
        DrawWispRing(out,plane,r,Time*5,.89f*blow);
        for(int j=0;j<(Fast?7:13);j++){
            const float a=Time*5+j*2.4f;
            DrawCloud(out+plane.RotateVector(FVector(FMath::Cos(a),FMath::Sin(a),.21*FMath::Cos(5*a)))*r,
                      (.043f+.18f*u)*size,Time+j,.58f*blow);
        }
    }
}
void DrawAster(V position,V direction,float size,float stride,float cast,float hurt,float drink=0,float boxing=0,float smoke=0,float mountLift=0,int echo=0){
    #include "AdventureBind.inl"
    (void)HoundBind;(void)SentinelBind;
    if(size<.002f)return;
    auto& motion=RivalMotion[echo];
    const bool riding=mountLift>0;
    motion.tick(riding?2:1,echo,Time,position,Yaw(direction),stride,hurt,0,riding?1.f:0.f,cast);
    const bool vault=!InSky()&&!InDraw();
    const float draft=vault&&G.duelPhase==1?G.potionProgress:0.f;
    const bool crash=InSky()&&Sky.stage==FFlight::Crash;
    const float tumble=crash?FMath::SmoothStep(2.33f,3.85f,Sky.age):0.f;
    const float fallen=tumble*(1-FMath::SmoothStep(3.93f,5.45f,Sky.age));
    const float landing=crash?FMath::SmoothStep(4.56f,5.25f,Sky.age)*(1-FMath::SmoothStep(5.42f,6.55f,Sky.age)):0.f;
    const bool college=InDraw()&&Bout.stage==FLastDraw::College;
    const auto find=FSmokeMotion::discovery(college?float(Bout.age):0.f);
    const float beg=InDraw()&&Bout.stage==FLastDraw::Plea?1-FMath::SmoothStep(.28f,2.47f,float(Bout.age)):0;
    const float kneel=find.bend*.79f+.89f*beg+landing+FMath::SmoothStep(.0f,.15f,draft)*(1-FMath::SmoothStep(.22f,.46f,draft));
    const float face=riding?Yaw(direction):motion.yaw;
    const float drag=FMath::Clamp(float(motion.pace*1.31f),0.f,1.f)*(1-boxing);
    const float turn=motion.turn;
    const float lead=FMath::Clamp(FReliquaryMotion::difference(Yaw(direction),face),-39.f,39.f);
    stride=riding?stride:FMath::Min(1.f,FMath::Max(drag,stride*.42f));
    const float breath=FMath::Sin(Time*2.34f);
    const float phase=riding?Time*8.2f:motion.phase*2*PI;
    const float swing=stride*FMath::Sin(phase),step=stride*FMath::Cos(phase*2);
    const float flinch=FMath::Clamp(hurt*6,0.f,1.f);
    const float attack=FMath::Clamp(cast,0.f,1.f);
    const auto pipePose=FSmokeMotion::pipe(Bout,-1,echo);
    const float reach=FMath::Max(drink,smoke*pipePose.lift)*(college?find.reach:1.f);
    const float shift=FMath::Sin(Time*6.44f)*boxing;
    const float talking=AsterSpeaking(),word=AsterWord;
    const float rest=(1-stride)*(1-attack)*(1-boxing);
    const float glance=FMath::Sin(1.27f*Time)+.32f*FMath::Sin(2.4f*Time);
    const float fall=InDraw()&&Bout.stage==FLastDraw::Knockout?FMath::SmoothStep(.08f,.91f,float(Bout.age)):0.f;
    const float cross=InDraw()&&Bout.theirs%2?-1.f:1.f;
    const float impact=InDraw()?-Bout.wizardAt(Bout.lastPunch()).hand*flinch:flinch;
    const float heel=FMath::Abs(shift);
    FReliquaryPose pose;
    auto& r=pose.Bend;
    r[0]=FRotator(-2*stride+3*heel,6*swing+4*rest*glance,2*swing+2*shift);
    r[1]=FRotator(-3-7*stride-6*attack+2*breath+18*flinch,-13*swing+18*attack-9*reach,-3*swing+6*shift);
    r[2]=FRotator(4+5*stride+4*attack+17*drink-7*smoke+2*breath,9*swing-12*attack+5*breath,2*breath+flinch*14);
    r[3]=FRotator(-9*stride+3*breath-6*attack,3*swing,3*breath);
    r[17].Pitch=-.4f-10.f*talking-3.1f*flinch;
    r[17].Yaw=1.1f*talking*glance;
    r[1].Pitch-=motion.lean*4.3f+3.7f*drag+23*kneel;
    r[2].Pitch-=18*kneel;
    r[1].Roll-=turn*5.2f;
    r[1].Yaw+=lead*.31f;
    r[2].Yaw+=lead*.68f;
    r[2].Roll+=turn*2.8f;
    r[2].Pitch+=2.1f*drag+.8f*motion.lean;
    r[3].Pitch+=motion.flap.x*.64f;
    r[3].Yaw+=motion.tail.x*.73f;
    r[3].Roll+=turn*2.8f;
    r[1].Yaw+=rest*(8+5*word);
    r[1].Pitch+=rest*(-3+2*glance+5*word);
    r[2].Yaw+=rest*(-8-5*word-2*glance);
    r[2].Roll+=rest*(2+1.7f*glance);
    r[2].Pitch+=rest*(1.4f-3*word+2*talking);
    if(smoke>.01f){
        const float gasp=FMath::Sin(PI*pipePose.blow);
        r[1].Pitch+=6*reach-6*gasp;
        r[2].Pitch+=4*reach+2*gasp;
        r[2].Yaw+=6*reach;
        r[17].Pitch-=4*gasp;
    }
    if(boxing>.01f){
        r[1].Pitch=-7-8*attack+12*flinch+2*breath+6*heel;
        r[1].Yaw=-cross*17*attack+10*impact+3*shift;
        r[1].Roll=5*shift-6*impact;
        r[2].Pitch=4+11*flinch+5*attack;
        r[2].Yaw=11*cross*attack+7*impact;
        r[2].Roll=-6*impact-3*shift;
        r[3].Pitch=-3+8*attack-14*flinch;
        r[3].Yaw=-9*impact+3*shift;
        r[0].Pitch+=fall*81;
    }
    for(int side=0;side<2;side++){
        const int j=6+4*side;
        const float sign=side?-1.f:1.f;
        const float k=sign*swing;
        const bool useLeft=InDraw()?Bout.theirs%2==1:shift<0;
        const float jab=(bool(side)==useLeft)?attack*boxing:0;
        r[4+side]=FRotator(-7*stride+9*k+3*FMath::Sin(phase*.47f+side),4*breath,sign*5*attack);
        r[j].Pitch=25*k+6*boxing+36*kneel;
        r[j+1].Pitch=-28*FMath::Max(0.f,k)-11*boxing-63*kneel;
        if(mountLift>0){
            r[j]=FRotator(57+2*breath,sign*14,-sign*23);
            r[j+1]=FRotator(-72+2*swing,0,sign*6);
            r[4+side]=FRotator(-42+9*FMath::Sin(Time*7+side),5*breath,sign*11);
            r[3].Pitch=-33+6*FMath::Sin(Time*6.2f);
        }
        const float sideWind=FMath::Sin(Time*3.27f+side*.94f+1.3f*motion.slide);
        r[4+side].Pitch+=.68f*(motion.tip.x-motion.flap.x)+sideWind*(.56f+1.37f*drag);
        r[4+side].Yaw+=motion.twist.x*.67f+motion.tail.x*.24f+sign*2.8f*drag;
        r[4+side].Roll+=sign*(1.2f*sideWind+3.5f*drag)+turn*2.8f;
        float arm=(mountLift>0?27:0)-15*k+(side?30:67)*attack+2*breath;
        float elbow=21+9*FMath::Abs(k)+(side?33:9)*attack;
        const float phrase=rest*word*(side?.69f:1.f);
        const float cadence=rest*(.44f+.56f*word)*FMath::Sin(1.6f*Time+.43f*side);
        arm+=cadence*(side?6:10)+turn*sign*6;
        elbow+=7*cadence+(side?1.f:.6f)*motion.lean*6.f;
        arm+=phrase*(16+12*glance);
        elbow+=phrase*(44+7*breath);
        if(side){arm=FMath::Lerp(arm,51.f,reach);elbow=FMath::Lerp(elbow,108.f,reach);}
        r[j+2]=FRotator(FMath::Lerp(arm,37.f+60*jab+4*heel,boxing),-sign*(13*boxing+10*phrase),-sign*(5+8*phrase));
        r[j+3]=FRotator(FMath::Lerp(elbow,116.f-107*jab,boxing),-sign*(12*boxing-9*jab+(side?29*reach:0)),0);
        if(InDraw()&&Bout.stage==FLastDraw::Gloves){
            const auto toss=FSmokeMotion::sweep(FSmokeMotion::tossAge(Bout,-1,side));
            r[j+2].Pitch+=36*toss.gather+51*toss.flick;
            r[j+2].Yaw-=sign*(29*toss.gather-13*toss.flick);
            r[j+2].Roll-=sign*37*toss.flick;
            r[j+3].Pitch+=57*toss.gather+31*toss.flick;
        }
        r[j].Pitch+=boxing*(7+2*sign*shift+6*heel)+fall*72;
        r[j+1].Pitch-=boxing*(12+8*heel)+fall*52;
        r[14+side]=FRotator(side?-15*reach:-12*attack,0,sign*5*breath);
        if(!side&&vault){
            // The wand rises diagonally from the fist at rest. Cock the
            // wrist as the forearm extends so the tip sweeps downrange.
            r[14].Pitch-=32.f*attack;
            r[14].Yaw-=15.f*attack;
        }
    }
    if(crash){
        const float fling=FMath::Sin(PI*tumble);
        r[0].Pitch+=fallen*81;
        r[0].Roll+=fling*22;
        r[1].Pitch-=fling*22+landing*14;
        r[2].Pitch-=fallen*27;
        for(int k:{8,12}){
            r[k].Pitch+=fling*64+landing*43+fallen*23;
            r[k].Roll+=(k==8?-1:1)*(fling*34+fallen*17);
        }
    }
    const auto frame=Rotary(0,face);
    const FVector at=Pos(position,mountLift)+frame.RotateVector(FVector(.038*attack-.04*flinch,.058*shift,.019*step-.026*heel-.017*flinch-.73*fall-.64*fallen-.143*kneel))*size;
    ReliquaryPose(pose,AsterBind,at,face,size,boxing>.01f||InDraw()||mountLift>0,false,drink>.02f||smoke>.01f);
    if(mountLift<=0&&boxing<.5f){
        for(int i:{-1,1}){
            const auto anchor=pose.At[1]+pose.Rotation[1].RotateVector(FVector(.181,.324*i,.332))*size;
            Emit("RPendant",anchor,frame*Rotary(motion.pendant.x*.56f+3*breath+4*shift,4*glance,
                motion.pendant.x+3*i*breath+2*swing),size);
        }
    }
    // Eyes are seated on the modeled orbits. A brief closing blink, iris
    // saccades and an asymmetrical brow move independently of the head.
    const auto& head=pose.Rotation[2];
    const auto& skull=pose.At[2];
    if(FVector::DistSquared(Lens->GetActorLocation()*.01,skull)<FMath::Square(10.*size)){
        const float cycle=FMath::Fmod(Time+.15f*FMath::Sin(Time*.44f),3.97f);
        const float blink=FMath::Max(1-FMath::SmoothStep(.008f,.092f,FMath::Abs(cycle-2.72f)),flinch*.93f);
        const float gaze=.0012f*FMath::Sin(2.8f*Time)+.00057f*FMath::Sin(5.2f*Time);
        const auto ripple=Rotary(-1.28f*breath+1.6f*impact+.13f*motion.flap.x,1.83f*glance+.22f*motion.tail.x);
        Emit("RTeeth",skull,head,size);
        Emit("RLowerLip",pose.At[17],pose.Rotation[17],size);
        for(int k=0;k<2;k++){
            const float side=k?1.f:-1.f;
            const auto& curl=motion.hair[k];
            const float windScale=ReduceMotion?.33f:1.f;
            const float idle=FMath::Sin(3.58f*Time+1.3f*k+echo);
            const FVector root=skull+head.RotateVector(FVector(.002,-.015+.083*side,.211))*size;
            const auto shape=Rotary(windScale*(curl.drag.x+idle*.74f+impact*2.5f),windScale*glance*1.3f,
                                      windScale*(curl.shear.x-idle*.38f-shift*1.9f));
            Emit(k?"RWavesR":"RWavesL",root,head*shape,size);
        }
        Emit("RStubble",pose.At[17],pose.Rotation[17],size);
        Emit("RWhiskers",skull,head,size);
        Emit("RSideburn",skull,head*ripple,size);
        for(int i=0;i<2;i++){
            const float sign=i?-1.f:1.f;
            const auto q=head*Rotary(0,17*sign);
            const auto socket=skull+head.RotateVector(AsterOrbits[i])*size;
            if(blink<.96f){
                const auto scale=FVector(1,1,1-.96*blink)*size;
                Put("RSclera",socket,q.Rotator(),scale);
                Put("RIris",socket+q.RotateVector(FVector(0,gaze,.00063*breath))*size,q.Rotator(),scale);
            }
            if(blink>.02f)Put("RBlink",socket,q.Rotator(),FVector(1,1,blink)*size);
            const float high=.014f+.003f*breath+.005f*word*(i?.47f:1.f)-.003f*flinch;
            Emit("RBrow",socket+q.RotateVector(FVector(.001,0,high))*size,q*Rotary(0,0,-sign*(8+9*attack)),size);
        }
    }
    if(InSky()){
        AsterSpark=pose.At[14]+pose.Rotation[14].RotateVector(FVector(.05,0,-.063))*size;
    }
    if(vault){
        AsterSpark=pose.At[14]+pose.Rotation[14].RotateVector(FVector(.312648,.029311,.376154))*size;
        const float rise=G.duelPhase>=2?1.f:FMath::SmoothStep(.6f,.98f,draft);
        if(rise>.01f){
            const auto circlet=head*Rotary(0,2.2f*glance);
            const auto offset=skull+head.RotateVector(FVector(0,0,.19*(1-rise)))*size;
            Emit("RCrownKeys",offset,circlet,size*rise);
            Emit("RCrownCoals",offset,circlet,size*rise);
        }
    }
    if(drink>.02f){
        // The neck meets the animated lips and tips back as the head rises.
        // Drive the elbow from the bottle, so it cannot slide out of the grip.
        const float tilt=FMath::SmoothStep(.28f,1.f,drink);
        const auto rotation=frame*Rotary(113*tilt,-10+3*breath);
        const auto lip=skull+head.RotateVector(FVector(.123,-.015,.074))*size;
        const auto aim=lip-rotation.RotateVector(FVector(0,0,.143))*size;
        const auto wrist=FMath::Lerp(pose.At[15],aim+frame.RotateVector(FVector(-.008,-.076,-.015))*size,
            FMath::SmoothStep(.15f,.97f,drink));
        const auto pole=frame.RotateVector(FVector(.21,-.65,-1));
        ReliquaryReach(pose,12,13,15,frame,(AsterBind[13].Rest-AsterBind[12].Rest)*size,
                        (AsterBind[15].Rest-AsterBind[13].Rest)*size,wrist,pole);
        Emit("RAster12",pose.At[12],pose.Rotation[12],size);
        Emit("RAster13",pose.At[13],pose.Rotation[13],size);
        Emit("RFistL",pose.At[15],pose.Rotation[13]*Rotary(-18,19),size);
        const auto bottle=pose.At[15]+frame.RotateVector(FVector(.008,.076,.015))*size;
        Emit("RPotion",bottle,rotation,size*FMath::SmoothStep(.02f,.22f,drink));
    }
    if(smoke>.01f){
        const auto lip=skull+head.RotateVector(FVector(.115,-.015,.071))*size;
        const float lower=1-pipePose.lift;
        auto start=lip+frame.RotateVector(FVector(.128,-.068,-.308))*(lower*size);
        auto orient=head*Rotary(-22-9*lower+1.8*breath,-55-6*lower);
        if(college){
            start=FMath::Lerp(Pos({.108f,-2.99f},1.14f),start,double(find.lift));
            orient=FQuat::Slerp(Rotary(0,90),orient,find.lift);
        }
        const auto grip=start+orient.RotateVector(FVector(.117,-.046,-.121))*size;
        const auto contact=college?FMath::Lerp(pose.At[15],grip,double(find.reach)):grip;
        ReliquaryReach(pose,12,13,15,frame,(AsterBind[13].Rest-AsterBind[12].Rest)*size,
                       (AsterBind[15].Rest-AsterBind[13].Rest)*size,contact,frame.RotateVector(FVector(.12,-.68,-1)));
        Emit("RAster12",pose.At[12],pose.Rotation[12],size);
        Emit("RAster13",pose.At[13],pose.Rotation[13],size);
        // Aster reaches across the open book first. Slide the whole
        // hand from his current wrist to the fixed stem before the lift.
        Emit("RRivalGrip",start+(pose.At[15]-grip),orient,size);
        DrawBriar(start,orient,size,pipePose.heat,pipePose.blow,true);
    }
    if(attack>.01f&&boxing<.01f&&drink<.01f&&smoke<.01f){
        const FVector hand=vault?AsterSpark:pose.At[14]+frame.RotateVector(FVector(.17,0,.03))*size;
        Emit("RAmethyst",hand,Rotary(Time*122,Time*68),size*attack*.176f);
        Emit("RAmethystRing",hand,Rotary(77,face,Time*150),size*attack*.36f);
    }
}

void ReliquaryFlame(V point,float size=1.f){
    Emit("RBrazier",Pos(point),FQuat::Identity,size);
    const float t=Time*8.74f+point.x*.75f+point.z;
    const FVector source=Pos(point,1.33f*size);
    Put("RFire",source,FRotator(5*FMath::Sin(t*.7f),Time*59,0),FVector(.77,.77,.56+.17*FMath::Cos(t))*size);
    const FVector tangent=FVector::CrossProduct(FVector::UpVector,(source-Lens->GetActorLocation()*.01).GetSafeNormal()).GetSafeNormal();
    const auto clear=FLinearColor(1,.28f,.06f,0);
    for(int j=0;j<=7;j++){
        const float u=j/7.f;
        const auto p=source+FVector(0,0,.97*u*size)+tangent*(size*(.05+.18*u)*FMath::Sin(t*.77f-6*u));
        const auto span=tangent*(size*(.71-.55*u));
        Plasma.Vertex(p-span,clear);
        Plasma.Vertex(p,FLinearColor(1,.36f-.28f*u,.044f,.74f*(1-u)));
        Plasma.Vertex(p+span,clear);
        if(j)Plasma.Row(3);
    }
}
void ReliquaryStar(V point,float up,const char* dye="RJade",float size=1.f){
    const float phase=Time*2+point.x;
    const auto at=Pos(point,up+.14f*FMath::Sin(phase)*size);
    Emit(dye,at,Rotary(0,Time*61),.33f*size);
    Emit("RArmillary",at,Rotary(64,Time*44,Time*38),.42f*size);
    Emit("RArmillary",at,Rotary(22,-Time*75),.317f*size);
}
void ReliquarySky(int light){
    const auto zero=FVector::ZeroVector;
    Put(light==0?"RDay":light==1?"RNight":"RBlueHour",zero,FRotator(0,Time*.07f,0));
    Put(light==0?"RDayRidge":light==1?"RNightRidge":"RBlueHourRidge",zero);
    if(light)Put("RStars",zero,FRotator(0,Time*.18f,0));
    Emit("RSun",FVector(88,-52,light==1?39:27),FQuat::Identity,light==1?6.5f:4.5f);
}
void AdventureEcho(V point,int index){
    ReliquaryStar(point,1.44f,index==0?"RHoney":index==1?"RAmethyst":"RJade",1.04f);
    Put("RJadeRing",Pos(point,.058f),FRotator::ZeroRotator,FVector(1.15));
    for(int k=0;k<7;k++){
        const float t=Time*1.3f+k*2.4f;
        Put("RJade",Pos(point+V{FMath::Cos(t),FMath::Sin(t)}*.51f,.27f+.42f*(1+FMath::Sin(t*.85f))),FRotator::ZeroRotator,FVector(.021,.021,.08));
    }
}
void AdventureSummit(bool beyond){
    LoadAdventureArt();
    if(Solstice.Ready){WinterMeridian(beyond);return;}
    ReliquarySky(beyond?2:1);
    Put("RSummit",FVector::ZeroVector);
    FRandomStream rng(7224);
    for(int i=0;i<36;i++){
        const float yaw=i*10.f;
        const V dir=Forward(yaw);
        const float radius=rng.FRandRange(15.7f,17.64f);
        Put("RCrags",Pos(dir*radius,-.35f),FRotator(0,yaw,0),FVector(1.33,1.2,rng.FRandRange(.47f,1.88f)));
        if(i%6==0)Put("RFir",Pos(dir*(radius-.25f)),FRotator(0,17*i,0),FVector(rng.FRandRange(.56f,1.22f)));
        if(i%6==0)ReliquaryFlame(dir*13.4f);
    }
    // Rings of inlaid brass and a broken winter observatory frame the duel.
    Put("ROrbits",FVector::ZeroVector);
    for(int i=-2;i<=2;i++){
        const V p={i*4.24f,-12.3f+.5f*i*i};
        Put("RColumn",Pos(p),FRotator(0,i*17,0),FVector(.72,.72,i==0?.37:.53+.09*i));
        if(!i)ReliquaryStar(p,4.27f,beyond?"RHoney":"RAmethyst",3.36f);
    }
    for(int i=0;i<55;i++){
        const float x=rng.FRandRange(-17,17),z=rng.FRandRange(-17,17);
        const float h=10.f-FMath::Fmod(Time*.69f+i*.473f,10.f);
        const V p={x+.6f*FMath::Sin(h*1.144f+z),z+.31f*FMath::Cos(h+x)};
        Emit("RJade",Pos(p,h),Rotary(h*71,h*39),.009f+.012f*rng.FRand());
    }
}
#include "ReliquaryStory.inl"
void AdventureGates(bool meadow){
    const bool overhead=CouchView();
    const auto& arena=G.arena();
    for(int j=0;j<arena.roomCount;j++){
        const auto& hole=arena.seals[j].holes[0];
        const V p={hole.x,hole.z};
        const FRotator turn(0,hole.vertical?90:0,0);
        const FVector scale(1,hole.w/4.4f,overhead?.21:meadow?.81:1);
        const bool open=(G.opened&(1<<j))!=0;
        const bool ready=!open&&j==(meadow?G.meadowStage:G.chapter)&&G.clueGiven;
        if(!overhead||!open)Put("RArc",Pos(p),turn,scale);
        // A released grate sinks below the sill and leaves a brief burst
        // of embers. The locked state comes only from the simulated gate.
        const float age=open?QuestCard.sealTime(j,meadow,Time):0.f;
        if(age>1.31f||age<0.f)continue;
        const float lowered=FMath::SmoothStep(0.f,ReduceMotion?.27f:.68f,age);
        const float shrink=1.f-FMath::SmoothStep(0.f,.33f,age);
        const float lift=2.07f*scale.Z;
        if(lowered<1.f)
            Put("RSeal",Pos(p,-.06f-5.56f*scale.Z*lowered),turn,scale);
        if(shrink>.001f){
            const auto latch=Pos(p,lift+.33f*(1-shrink));
            const FQuat ring=Rotary(90,turn.Yaw,Time*38+(ReduceMotion?0.f:162.f*(1-shrink)));
            Emit("RArmillary",latch,ring,.545f*shrink);
            Emit(ready||open?"RJade":"RScarlet",latch,Rotary(0,Time*65),.267f*shrink);
            if(ready||open)Emit("RJadeRing",latch,ring,(.67f+.052f*FMath::Sin(Time*6))*shrink);
        }
        if(open&&!ReduceMotion){
            const V across=hole.vertical?V{0,1}:V{1,0};
            for(int i=0;i<(Fast?14:27);i++){
                const float t=(age-.01f*i)/1.04f;
                if(t<0||t>1)continue;
                const float seed=2.f*FMath::Frac(i*.618034f)-1.f;
                const float fall=1.f-(1.f-t)*(1.f-t);
                const float z=lift*(1-fall)+t*(1-t)*(1.3f+.62f*FMath::Sin(i*5.f));
                const V point=p+across*(seed*hole.w*.5f*fall);
                Emit(i%3?"RHoney":"RJade",Pos(point,z),Rotary(Time*158+i*17,i*13),.056f*(1-t));
            }
        }
    }
}
#include "ReliquaryWater.inl"
void StarlingGarden(){
    const bool overhead=CouchView();
    ReliquarySky(0);
    Put("RMeadow",FVector::ZeroVector);
    Put("RThatch",FVector::ZeroVector);
    KingfisherBrook();
    FRandomStream rng(34124);
    for(int i=0;i<116;i++){
        const V p={rng.FRandRange(-23,23),rng.FRandRange(-23,23)};
        const FRotator rot(ReduceMotion?0:4*FMath::Sin(2.8f*Time+.52f*p.x+.72f*p.z),131*i,0);
        const float sz=rng.FRandRange(.55f,1.26f);
        Put("RPoppies",Pos(p),rot,FVector(sz));
    }
    for(int edge=0;edge<4;edge++){
        for(int i=0;i<16;i++){
            const auto d=Forward(90*edge);
            const V across={-d.z,d.x};
            const V edgePoint=d*24.35f+across*(3*i-22.5f);
            Put("RHedge",Pos(edgePoint,-.16f),FRotator(0,90*edge,0),FVector(1.12,1,overhead?.38:.69));
            const V treePoint=edgePoint+d*rng.FRandRange(2.1f,6.26f);
            const float treeSize=rng.FRandRange(.85f,1.98f);
            Put(i%3==0?"RAutumn":i%3==1?"ROak":"RFir",Pos(treePoint,-.53f),FRotator(0,97*i+edge*13,0),FVector(overhead?.32f*treeSize:treeSize));
        }
    }
    for(const V sign:Night::meadowSigns){
        for(int side:{-1,1})ReliquaryFlame(sign+V{1.17f*side,0},.48f);
        Put("RPlanter",Pos(sign));
    }
    const V entrance=Night::meadowEntrance;
    Put("RDescent",Pos(entrance),FRotator::ZeroRotator,FVector(1,1,overhead?.22:1));
    Put("RDark",Pos(entrance+V{0,2.17f},-.14f),FRotator::ZeroRotator,FVector(.32,5.3,overhead?.57:2.64));
    for(int side:{-1,1}){
        Put("RCrags",Pos(entrance+V{side*3.86f,1.96f}),FRotator(0,side*39,0),FVector(1,1,overhead?.46:2.1));
        if(!overhead){
            Put("RHoney",Pos(entrance,1.889f)+FVector(.996,side*2.214f,0),FRotator::ZeroRotator,FVector(.093,.093,.147+.013*FMath::Sin(8*Time)));
        }
    }
    if(G.meadowStage==3&&G.clueGiven)ReliquaryStar(entrance,1.83f,"RJade",1.38f);
    // The kingfishers circle the next seal or the safe-line crossing.
    V guide={-13,10};
    if(!G.meadowStarted){
        guide=FGoldenTrail::StoryEnd(G,G.meadowStage?FGoldenTrail::BeyondSeal:FGoldenTrail::LeaveCamp);
    }else if(G.meadowStage==3)guide=entrance;
    else{
        auto& hole=G.arena().seals[G.meadowStage].holes[0];
        guide={hole.x,hole.z};
        guide=guide+V{hole.vertical?-2.6f:0.f,G.meadowStage==0?2.6f:G.meadowStage==2?-2.6f:0.f};
    }
    for(int i=0;i<3;i++){
        const float t=Time*1.28f+i*2.094f;
        const V p=guide+V{FMath::Sin(t),FMath::Cos(t)}*1.58f;
        const auto at=Pos(p,2.44f+.44f*FMath::Cos(t*2));
        const float yaw=Yaw({FMath::Cos(t),-FMath::Sin(t)});
        const float flap=FMath::Sin(Time*19+i*2);
        Put("RKingfisher",at,FRotator(4*flap,yaw,8));
        Put("RPinion",at,FRotator(0,yaw,flap*52));
        Put("RPinion",at,FRotator(0,yaw,180-flap*52));
    }
}
#include "ReliquaryHalls.inl"
void DrownedVault(){
    const bool overhead=CouchView();
    const auto& a=G.arena();
    Put("RVaultFloor",FVector::ZeroVector);
    ReliquaryHalls(overhead);
    // Saint reliefs repeat the celestial gate silhouette in the opening and
    // final rooms. Cool light visibly spills downwards from the central stone.
    for(int chamber=0;!overhead&&chamber<2;chamber++){
        const V centre=chamber?V{16,23.76f}:V{0,.481f};
        const float yaw=chamber?180:0;
        const auto at=Pos(centre,3.08f);
        Put("RSaints",at,FRotator(0,yaw,0),FVector(.41,1,1));
        Put("RRuneClock",at,FRotator(0,yaw,0));
        const FVector face=at+FVector(chamber?.17:-.17,0,0);
        Emit("RArmillary",face,Rotary(90,yaw,Time*13),.71f);
        Emit(chamber?"RAmethyst":"RJade",face,Rotary(0,Time*78),.36f);
        for(int k=0;k<17;k++){
            const float v=FMath::Frac(k*.631f+Time*.31f);
            const auto loc=face+FVector(0,.18*FMath::Sin(k*7+Time*3),-.45-v*2.43);
            Emit(chamber?"RAmethyst":"RJade",loc,Rotary(0,137*k),.041f*FMath::Sin(PI*v));
        }
    }
    // Preserve clear sight lines during pulled-back camera shots.
    if(!overhead&&(!Lens||Lens->GetActorLocation().Z<800)){
        Put("RCeiling",FVector(0,0,10.1));
        for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++)
            Put("RFangs",FVector(7*j,7*i,9.22),FRotator(0,i*133+62*j,0),FVector(1.75,1.75,1));
    }
    for(int j=0;j<4;j++){
        const V d=Forward(90*j),t={-d.z,d.x};
        for(int i=0;i<16;i++){
            const V p=d*24.3f+t*(3*i-22.5f);
            Put("RBrick",Pos(p),FRotator(0,90*j,0),FVector(1.01,1,overhead?.16:1.48));
            if(i%3==0)ReliquaryFlame(p-d*.8f,.84f);
        }
    }
    for(int i=12;i<Night::arenas[3].count;i++){
        const auto& b=a.walls[i];
        const V p={b.x,b.z};
        switch(i){
            case 14:case 17:Put("RSarcophagus",Pos(p),FRotator::ZeroRotator,FVector(b.d/4.2,b.w/2.2,1));break;
            case 16:Put("RSkulls",Pos(p));break;
            case 18:case 19:Put("RDesk",Pos(p));Put("RCandles",Pos(p+V{.87f,0},1.14f));break;
            case 20:Put("RColumn",Pos(p),FRotator::ZeroRotator,FVector(1.33,1.33,overhead?.18:.35));ReliquaryStar(p,overhead?1.28f:3.63f,"RJade",3.44f);break;
            default:Put("RColumn",Pos(p),FRotator::ZeroRotator,FVector(b.w/1.4,b.w/1.4,overhead?.2:b.h/5.5));break;
        }
    }
    Put("RLibrary",Pos({0,-23.1f}),FRotator(0,180,0),FVector(1,1,overhead?.27:1.));
    for(int side:{-1,1}){
        Put("RLibrary",Pos({6.71f*side,-10.9f}),FRotator(0,-90*side,0),FVector(.77,.82,overhead?.27:1.));
    }
    VaultSeepage();
    for(int i=-2;i<=2;i++){
        if(i)ReliquaryFlame({-16+i*2.f,11.5f});
    }
    // PickupFixtures draws the animated chest and both altars once.

}

#include "ReliquaryCamera.inl"
void AsterConversation(FVector& eye,FVector& target,float& fov)const{
    const auto shot=FReliquaryCamera::frame(G);
    eye=Pos(shot.eye,shot.high);target=Pos(shot.target,shot.look);fov=shot.lens;
    if(!ReduceMotion){
        // Move down the checked sightline, preserving the wall and party
        // clearance of the selected shoulder. Push in tighter on accusations.
        const float phase=FMath::SmoothStep(0.f,G.dialogue<5?4.1f:2.2f,Time-QuestCard.Started);
        if(G.dialogue<7){
            const float push=G.dialogue==3||G.dialogue==4?.13f:.067f;
            eye=FMath::Lerp(eye,target,push*phase);
            fov-=phase*(G.dialogue==4?4.6f:2.f);
        }
        if(G.dialogue==7)fov+=3.f*phase;
    }
}
// Twelve swept panels reflect bands of cold vault light. Facet seams rotate
// around the true interception centre, and the newest reflected hit sends a
// ring back across the ward in the original caster's direction.
void ReliquaryMirror(V point,float scale){
    const float warm=G.mirrorActive>0?FMath::SmoothStep(0.f,.19f,G.mirrorActive):
        .13f+.75f*FMath::SmoothStep(0.f,1.35f,1.35f-G.mirrorWindup);
    const auto centre=Pos(point,1.09f*scale);
    const float radius=(.96f+.026f*FMath::Sin(4*Time))*scale;
    const float spin=Time*(ReduceMotion?.08f:.44f);
    const FLinearColor edge(.15f,.81f,1,.48f*warm),glass(.24f,.59f,1,.046f*warm);
    for(int panel=0;panel<12;panel++){
        const float azimuth=panel*PI/6+spin;
        const FVector ray(FMath::Cos(azimuth),FMath::Sin(azimuth),0),up(0,0,1.22f);
        const FVector next(FMath::Cos(azimuth+PI/6),FMath::Sin(azimuth+PI/6),0);
        for(int layer=0;layer<=8;layer++){
            const float theta=-PI*.5f+PI*layer/8;
            const auto v=centre+up*(radius*FMath::Sin(theta));
            const float width=radius*FMath::Cos(theta);
            const auto a=v+ray*width,b=v+next*width;
            const FLinearColor sparkle(.96f,.67f,.32f,.128f*warm);
            const auto tint=(layer+panel*3)%11==0?sparkle:glass;
            Plasma.Vertex(a,edge);
            Plasma.Vertex(FMath::Lerp(a,b,.034f),tint);
            Plasma.Vertex(FMath::Lerp(a,b,.966f),tint);
            Plasma.Vertex(b,edge);
            if(layer)Plasma.Row(4);
        }
    }
    for(int j:{-1,1}){
        const float tilt=28*FMath::Sin(Time*1.41f+j);
        Emit("RJadeRing",centre,Rotary(tilt,Time*47+90*j),radius);
    }
    for(const auto& shot:G.reflections)if(shot.active&&shot.elapsed<.35f){
        const float age=shot.elapsed/.35f;
        const auto q=Rotary(-90,Yaw(shot.to-shot.from));
        const auto local=centre+q.GetUpVector()*radius*(1-.38f*age);
        Emit("RHoneyRing",local,q,scale*(.12f+.68f*age));
        break;
    }
}
void ReliquaryLance(const FVector& from,const FVector& to,float age){
    const auto path=to-from;
    if(path.SizeSquared()<.001)return;
    const auto basis=path.Rotation().Quaternion();
    const auto right=basis.GetRightVector(),up=basis.GetUpVector();
    const float light=(ReduceFlashes?.48f:.82f)*FMath::Sin(age*PI);
    for(int i=0;i<3;i++){
        for(int j=0;j<=22;j++){
            const float u=j/22.f,spin=u*13+Time*8+i*PI;
            const auto radial=right*FMath::Cos(spin)+up*FMath::Sin(spin);
            const auto cross=i?radial:up;
            const auto mid=from+path*u+radial*(i?.17f*FMath::Sin(u*PI):0.f);
            const float extent=i?.071f:.237f;
            const FLinearColor tint=i?FLinearColor(.58f,.14f,1,light):FLinearColor(.97f,.65f,1,light);
            Plasma.Vertex(mid-cross*extent,FLinearColor(.44f,.12f,1,0));
            Plasma.Vertex(mid,tint);
            Plasma.Vertex(mid+cross*extent,FLinearColor(.44f,.12f,1,0));
            if(j)Plasma.Row(3);
        }
    }
}

void DrawReliquaryDuel(){
    const auto& b=G.dragon;
    if(G.chapter!=5||!b.state||G.won)return;
    const bool priming=b.state==4,firing=b.state==5,leaving=G.duelPhase==3;
    const float growth=FReliquaryCamera::growth(G.potionProgress);
    const float drink=G.duelPhase==1?FMath::SmoothStep(.15f,.42f,G.potionProgress)*(1-growth):0;
    const float pulse=priming?b.phase:firing?1-b.phase:0;
    const float size=FReliquaryCamera::size(G);
    const float escape=G.escapeClock;
    const float vanish=leaving?FMath::SmoothStep(Sim::PortalRunEnd-.26f,Sim::PortalRunEnd+.15f,escape):0;
    const float running=leaving&&escape>Sim::PortalCastEnd?1.f:b.state==3&&(G.party[G.closestHuman(b.p)].p-b.p).length()>5.5f?.56f:0.f;
    const float spell=leaving&&escape<Sim::PortalCastEnd?FMath::SmoothStep(0.f,.9f,escape):pulse;
    const V dir=FReliquaryCamera::asterFacing(G);
    DrawAster(b.p,dir,size*(1-vanish),running,spell,b.hurt,drink);
    Crown[FMath::Clamp(b.round,0,5)]=Pos(b.p,(G.duelPhase==2?2.37f:2.12f)*size);
    if(G.duelPhase==1){
        for(int j=0;j<3;j++)
            Emit("RJadeRing",Pos(b.p,(.3f+.45f*j)*size),Rotary(8*FMath::Cos(Time*6+j),Time*120),(.5f+.29f*drink)*size);
    }
    if(G.mirrorActive>0||G.mirrorWindup>0)ReliquaryMirror(b.p,size);
    for(const auto& shot:G.reflections)if(shot.active){
        const auto at=Pos(shot.p,1.15f);
        Emit("RJade",at,Rotary(90,Yaw(shot.to-shot.from)),.246f);
        Emit("RAmethystRing",at,Rotary(90,Yaw(shot.to-shot.from)),.206f);
    }
    if(priming||firing){
        if(priming)for(int k=0;k<(Fast?9:16);k++){
            const float u=FMath::Frac(Time*1.73f+k*.618f);
            const float spin=Time*4.6f+k*2.4f;
            const auto offset=FVector(.49*FMath::Sin(spin),.49*FMath::Cos(spin),-.47)*(1-u)*size;
            Emit(G.attackKind==2?"RJade":"RAmethyst",AsterSpark+offset,Rotary(19,k*23),.041f*size*FMath::Sin(u*PI));
        }
        if(G.attackKind==0){
            if(firing)ReliquaryLance(AsterSpark,Pos(b.p+b.aim*b.breathLength,1.02f),b.phase);
            const float yaw=Yaw(b.aim);
            const V side={b.aim.z,-b.aim.x};
            for(int j=0;j<15;j++){
                const float along=(j+.5f)*b.breathLength/15;
                const V p=b.p+b.aim*along;
                for(int edge:{-1,1})
                    Put("RScarlet",Pos(p+side*(edge*.9f),.055f),FRotator(90,yaw,0),FVector(.048,.072,.035*b.breathLength));
                if(firing)Put("RAmethyst",Pos(p,.089f+.045f*FMath::Sin(Time*24+j)),FRotator(90,yaw,0),FVector(.039,.135,.039*b.breathLength));
            }
        }else if(G.attackKind==1){
            const float radius=firing?7*b.phase:7;
            for(int k:{-1,1})
                Emit(firing?"RAmethystRing":"RScarletRing",Pos(b.p,firing?.18f:.047f),FQuat::Identity,FMath::Max(.03f,radius+.85f*k));
            if(firing)for(int j=0;j<34;j++){
                const V p=b.p+Forward(j*360.f/34)*radius;
                Put("RScarlet",Pos(p,.122f),FRotator::ZeroRotator,FVector(.24,.24,.31));
            }
        }else{
            const int spawn=(G.duelTurns%3+3)%3;
            Emit("RAmethystRing",Pos(Night::adventureSpawns[5][spawn],.09f),FQuat::Identity,.22f+1.2f*pulse);
        }
    }
    if(leaving){
        const float opening=FMath::SmoothStep(.42f,2.28f,escape)*(1-FMath::SmoothStep(Sim::PortalRunEnd+.3f,Sim::PortalEnd,escape));
        if(opening>.01f){
            const auto at=Pos(G.escapeGate,1.97f);
            const auto axis=Rotary(90,Yaw(b.dir))*Rotary(0,Time*60);
            Emit("RDoorway",at,axis,2.12f*opening);
            Emit("RAmethystRing",at,axis,2.12f*opening);
            Emit("RArmillary",at,axis,2.34f*opening);
            for(int j=0;j<24;j++){
                const float a=Time*3+j*.262f;
                const FVector p=axis.RotateVector(FVector(FMath::Cos(a),FMath::Sin(a),0))*opening*(2.23+.24*FMath::Cos(4*a));
                Emit("RAmethyst",at+p,Rotary(Time*164,16*j),.134f*opening);
            }
        }
    }
}
void AdventureWorld(){
    LoadAdventureArt();
    const bool meadow=G.meadowActive;
    const float height=CouchView()?(meadow?.34f:.15f):1.f;
    if(meadow)StarlingGarden();else DrownedVault();
    // Use the same extents and door widths as simulation collision. The
    // remaining entries are landmarks and, at runtime, closed gate blockers.
    const auto& area=G.arena();
    for(int i=0;i<(meadow?5:12);i++){
        const auto& b=area.walls[i];
        const bool vertical=b.d>b.w;
        const float length=vertical?b.d:b.w;
        const int n=FMath::Max(1,FMath::RoundToInt(length/3));
        for(int j=0;j<n;j++){
            const float t=length*((j+.5f)/n-.5f);
            const V p={b.x+(vertical?0:t),b.z+(vertical?t:0)};
            Put(meadow?"RHedge":"RBrick",Pos(p,meadow?-.07f:0.f),FRotator(0,vertical?90:0,0),FVector(1,length/(3*n)+.015,height));
        }
    }
    AdventureGates(meadow);
    for(int slot=0;slot<Night::MaxDead;slot++)
        if(G.dead[slot].hp>0&&AdventureFoe(slot))DrawReliquaryFoe(slot);
    if(!meadow)DrawReliquaryDuel();
    if(QuestCard.Beat!=G.dialogue){
        QuestCard.Beat=G.dialogue;
        QuestCard.Started=Time;
    }
}

UPointLightComponent* VaultLight[3]={};
void UpdateVaultLights(){
    const bool portal=InSky()&&Sky.stage==FFlight::Portal;
    const bool skyScene=InSky()&&(Sky.stage==FFlight::Crash||Sky.stage==FFlight::Summon||Sky.stage==FFlight::Summit);
    const bool active=!Menu&&G.adventure&&!G.meadowActive&&(!InSky()||portal||skyScene);
    SolsticeWallLight(active&&!InSky()&&!InDraw());
    if(!active){
        for(auto* light:VaultLight)if(light)light->SetVisibility(false);
        return;
    }
    for(auto& lamp:VaultLight){
        if(!lamp){
            lamp=Component<UPointLightComponent>();
            lamp->SetCastShadows(false);
            lamp->SetAttenuationRadius(880);
        }
        lamp->SetVisibility(true);
    }
    const V hero=portal?V{16,15.6f}:G.party[Seat].p;
    const bool last=InDraw();
    const bool opponent=!last&&G.chapter==5;
    const V focus=last?V{0,-2}:opponent?G.dragon.p:hero;
    const V front=last?V{0,1}:opponent?(hero-focus).unit():G.party[Seat].dir;
    const V side={-front.z,front.x};
    const float top=opponent?2.06f*FReliquaryCamera::size(G):2.34f;
    const auto key=[&](int i,V p,float height,FLinearColor dye,float amount){
        VaultLight[i]->SetWorldLocation(Pos(p,height)*100);
        VaultLight[i]->SetLightColor(dye);
        VaultLight[i]->SetIntensity(amount);
    };
    if(skyScene){
        // Reuse the three dialogue lamps, never allocate a racing light.
        // In the crash shot the fallen mount casts blue back up the wall,
        // while a low amber sunset catches Aster's eyes under the brow.
        if(Sky.stage==FFlight::Crash){
            const float impact=FMath::SmoothStep(2.29f,2.41f,Sky.age)*(1-FMath::SmoothStep(2.65f,3.71f,Sky.age));
            key(0,{-1.37f,-8.38f},2.11f,FLinearColor(1,.56f,.32f),5700);
            key(1,{1.97f,-10.67f},2.24f,FLinearColor(.17f,.48f,1),3690);
            key(2,{-3.13f,-6.06f},1.26f,FLinearColor(.52f,.29f,1),1800+impact*(ReduceFlashes?0:2700));
        }else if(Sky.stage==FFlight::Summon){
            const auto mark=AirAt(Sky.target.x,Sky.target.y,Sky.target.d);
            const float u=FStormMotion::call(Sky.age).open;
            const V at={float(mark.Y),float(-mark.X)};
            key(0,at+V{-1.63f,1.41f},float(mark.Z)+2.97f,FLinearColor(.93f,.45f,.17f),5400*(1-.93f*u));
            key(1,at+V{1.6f,-2.8f},float(mark.Z)+7.06f,FLinearColor(.44f,.14f,1),u*14600);
            key(2,at+V{2.67f,3.57f},float(mark.Z)+4.56f,FLinearColor(.13f,.64f,1),7900);
        }else{
            key(0,{-5.14f,-2.6f},2.47f,FLinearColor(1,.56f,.36f),4420);
            key(1,{Sky.players[Seat].x-.68f,-2.13f},3.42f,FLinearColor(1,.72f,.53f),1910);
            key(2,{Sky.players[Seat].x-1.01f,2.56f},2.84f,FLinearColor(.11f,.54f,1),3480);
        }
        return;
    }
    if(last&&Bout.memory()){
        const float t=float(Bout.age);
        const bool spell=Bout.stage>=FLastDraw::Comets;
        const auto sun=FLinearColor(1,.58f,.22f);
        key(0,{-1.61f,-1.83f},3.64f,sun,6640);
        key(1,{1.96f,-5.8f},2.15f,FLinearColor(.31f,.58f,1),2610);
        const auto tone=Bout.stage==FLastDraw::Bloom?FLinearColor(.13f,.59f,1):
                        Bout.stage==FLastDraw::Eclipse?FLinearColor(.75f,.18f,.89f):sun;
        key(2,spell?V{1.27f,-2.96f}:V{.24f,-2.81f},spell?1.98f:1.36f,tone,spell?2710*FMath::SmoothStep(.1f,1.44f,t):440);
        return;
    }
    if(last&&Bout.stage==FLastDraw::Escape){
        const auto run=FSmokeMotion::escape(float(Bout.age));
        key(0,run.pos+V{-.92f,.61f},2.13f,FLinearColor(.33f,.62f,1),3460);
        key(1,{1.24f,-4.96f},2.07f,FLinearColor(.64f,.08f,1),7240*run.gate);
        key(2,{-.84f,2.21f},3.41f,FLinearColor(.68f,.34f,.11f),1740);
        return;
    }
    if(last&&FSmokeMotion::lineUp(Bout)){
        const auto mark=FSmokeMotion::mark(Bout,-1);
        const float fire=FSmokeMotion::pipe(Bout,-1).heat;
        key(0,mark+V{.76f,1.02f},1.69f,FLinearColor(1,.681f,.462f),3340+fire*1810);
        key(1,{-1.54f,1.47f},2.36f,FLinearColor(.72f,.87f,1),3110);
        key(2,{.47f,-1.69f},2.79f,FLinearColor(.31f,.43f,1),4380);
        return;
    }
    if(!last&&!opponent&&!portal){
        const FLinearColor hue=VaultMood(hero);
        key(0,hero+front*2.4f+side*1.35f,top,FLinearColor(1,.654f,.451f),5280);
        key(1,hero-front*1.3f-side*1.6f,top,hue,2310);
        if(CouchView()&&G.localPlayers==2)
            key(2,G.party[1].p,3.31f,VaultMood(G.party[1].p),3120);
        else key(2,hero+front*5.f,4.86f,hue,3120);
        return;
    }
    const bool close=last&&(Bout.stage<=FLastDraw::Smoke||Bout.boxing());
    key(0,close?V{-.79f,Bout.boxing()?1.52f:-1.46f}:focus+front*2.4f+side*1.35f,top,FLinearColor(1,.654f,.451f),last?7400:opponent?5200:6400);
    key(1,focus-front*1.3f-side*1.6f,top,FLinearColor(.14f,.7f,1),1950);
    key(2,hero+V{1,-1},2.9f,FLinearColor(.75f,.43f,1),910);
}
