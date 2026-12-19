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
}
float AdventureHeight(Night::V p) const{
    if(!G.meadowActive)return 0;
    // Identical to hill() in reliquary_landscape.py.
    return .29f*FMath::Sin(.223f*p.x+.123f*p.z)+.16f*FMath::Cos(.363f*p.z-.087f*p.x)+.075f*FMath::Sin(.51f*p.x-.3f*p.z);
}
bool AdventureFoe(int slot)const{
    return G.dead[slot].type==3||G.dead[slot].type==4;
}
struct FReliquaryBone{const char* Part;int Parent;FVector Rest;};
struct FReliquaryPose{
    FVector At[18];
    FQuat Rotation[18];
    FRotator Bend[18];
    FReliquaryPose(){for(auto& r:Bend)r=FRotator::ZeroRotator;}
};
template<int N> void ReliquaryPose(FReliquaryPose& pose,const FReliquaryBone (&bones)[N],
                                   FVector origin,float face,float size,bool fists=false){
    static_assert(N<=18);
    const auto q=Rotary(0,face);
    for(int j=0;j<N;j++){
        const int parent=bones[j].Parent;
        const FQuat orientation=parent<0?q:pose.Rotation[parent];
        pose.Rotation[j]=orientation*pose.Bend[j].Quaternion();
        pose.At[j]=parent<0?origin+q.RotateVector(bones[j].Rest)*size:
            pose.At[parent]+orientation.RotateVector(bones[j].Rest-bones[parent].Rest)*size;
        if(fists&&j>=14&&j<=16){
            if(j!=16)Emit(j==14?"RFistR":"RFistL",pose.At[j],pose.Rotation[j],size);
        }else if(*bones[j].Part)Emit(bones[j].Part,pose.At[j],pose.Rotation[j],size);
    }
}
float ReliquaryStride[Night::MaxDead]={};
void DrawReliquaryFoe(int slot){
    #include "AdventureBind.inl"
    (void)AsterBind;(void)AsterOrbits;
    const auto& a=G.dead[slot];
    const bool hound=a.type==3;
    const float dt=FMath::Clamp(Time-LastCastTime,0.f,.1f);
    const float strike=FMath::Clamp(a.casting/Sim::SwipeRecovery,0.f,1.f);
    const float brace=a.mind.swipeLeft>0?1-FMath::Clamp(a.mind.swipeLeft/Sim::swipeWindup(a),0.f,1.f):0;
    const float run=a.moving*(1-.7f*strike);
    ReliquaryStride[slot]+=dt*run*(hound?9.f:5.f);
    const float phase=ReliquaryStride[slot]+slot*2.4f;
    const float wave=FMath::Sin(phase)*run,load=FMath::Cos(phase*2)*run;
    const float bite=FMath::SmoothStep(.04f,.8f,strike);
    const float hurt=FMath::Clamp(6*a.hurt,0.f,1.f);
    const float look=FMath::Sin(2.3f*Time+slot);
    FReliquaryPose pose;
    auto& r=pose.Bend;
    const float face=Yaw(a.dir);
    const FVector forward=Rotary(0,face).GetForwardVector();
    const FVector base=Pos(a.p,load*(hound?.038f:.033f)-brace*.07f)+forward*(bite*.22f-.07f*brace-hurt*.06f);
    if(hound){
        r[0]=FRotator(load*3-8*brace+7*bite,0,2*wave+hurt*12);
        r[1]=FRotator(2*look+10*brace-12*bite+11*hurt,3*look,0);
        r[2]=FRotator(-9-19*brace-20*bite+3*look,0,0);
        r[3]=FRotator(7*look,21*wave+12*look,0);
        r[4]=FRotator(-3*look,24*FMath::Sin(phase-.7f),0);
        for(int leg=0;leg<4;leg++){
            const int j=5+leg*3;
            const float fore=leg>=2?1.f:-1.f;
            const float move=(leg%2?1:-1)*fore*wave;
            const float knee=fore*FMath::Max(0.f,-move);
            r[j].Pitch=31*move+fore*(14*bite-9*brace);
            r[j+1].Pitch=34*knee-fore*14*brace;
            r[j+2].Pitch=-15*move-13*knee;
        }
        ReliquaryPose(pose,HoundBind,base,face,1.f);
    }else{
        r[0]=FRotator(3*load-8*bite+9*hurt,5*wave+16*brace-18*bite,5*wave);
        r[1]=FRotator(4*look+5*hurt,6*look-10*brace,0);
        for(int arm=0;arm<2;arm++){
            const int j=2+4*arm;
            const float side=arm?-1.f:1.f;
            const float move=wave*side;
            r[j]=FRotator(-move*19+(arm?23:71)*bite+brace*24,0,side*(7+21*brace));
            r[j+1].Pitch=17+22*FMath::Max(0.f,move)+brace*49+14*bite;
            r[j+2].Pitch=move*24+brace*12;
            r[j+3].Pitch=-FMath::Max(0.f,move)*27-16*brace;
        }
        ReliquaryPose(pose,SentinelBind,base,face,1.f);
    }
    EnemyCrown[slot]=pose.At[1]+FVector(0,0,hound?.39:.58);
    for(int j:{-1,1}){
        const FVector eye=pose.At[1]+pose.Rotation[1].RotateVector(hound?FVector(.126,.092*j,.069):FVector(.148,.071*j,.13));
        Put(brace>0?"RScarlet":"RJade",eye,FRotator(90,0,0),FVector(.019,.031,.014)*(1+brace*.7f));
    }
}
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
void DrawBriar(FVector lip,FQuat facing,float size,float heat){
    const auto stem=facing*Rotary(0,-90);
    Emit("RPipe",lip,stem,size);
    if(heat<=.01f)return;
    Emit("RCoal",lip,stem,size);
    const FVector bowl=lip+stem.RotateVector(FVector(.22,0,.067))*size;
    Put("RHoney",bowl+FVector(0,0,.041)*size,FRotator(3,Time*128,0),
        FVector(.036,.036,.054+.018*FMath::Cos(14*Time))*(size*heat));
}
void DrawAster(V position,V direction,float size,float stride,float cast,float hurt,float drink=0,float boxing=0,float smoke=0,float mountLift=0){
    #include "AdventureBind.inl"
    (void)HoundBind;(void)SentinelBind;
    if(size<.002f)return;
    const float face=Yaw(direction);
    const float breath=FMath::Sin(Time*2.34f);
    const float phase=Time*(boxing>0?13.f:8.2f);
    const float swing=stride*FMath::Sin(phase),step=stride*FMath::Cos(phase*2);
    const float flinch=FMath::Clamp(hurt*6,0.f,1.f);
    const float attack=FMath::Clamp(cast,0.f,1.f);
    const float reach=FMath::Max(drink,smoke);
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
    r[17].Pitch=-.4f-6.8f*talking-3.1f*flinch;
    r[1].Yaw+=rest*(8+5*word);
    r[1].Pitch+=rest*(-3+2*glance+5*word);
    r[2].Yaw+=rest*(-8-5*word-2*glance);
    r[2].Roll+=rest*(2+1.7f*glance);
    r[2].Pitch+=rest*(1.4f-3*word+2*talking);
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
        r[j].Pitch=25*k+6*boxing;
        r[j+1].Pitch=-28*FMath::Max(0.f,k)-11*boxing;
        if(mountLift>0){
            r[j]=FRotator(57+2*breath,sign*14,-sign*23);
            r[j+1]=FRotator(-72+2*swing,0,sign*6);
            r[4+side]=FRotator(-42+9*FMath::Sin(Time*7+side),5*breath,sign*11);
            r[3].Pitch=-33+6*FMath::Sin(Time*6.2f);
        }
        float arm=(mountLift>0?27:0)-15*k+(side?30:67)*attack+2*breath;
        float elbow=21+9*FMath::Abs(k)+(side?33:9)*attack;
        const float phrase=rest*word*(side?.69f:1.f);
        arm+=phrase*(16+12*glance);
        elbow+=phrase*(44+7*breath);
        if(side){arm=FMath::Lerp(arm,51.f,reach);elbow=FMath::Lerp(elbow,108.f,reach);}
        r[j+2]=FRotator(FMath::Lerp(arm,37.f+60*jab+4*heel,boxing),-sign*(13*boxing+10*phrase),-sign*(5+8*phrase));
        r[j+3]=FRotator(FMath::Lerp(elbow,116.f-107*jab,boxing),-sign*(12*boxing-9*jab+(side?29*reach:0)),0);
        r[j].Pitch+=boxing*(7+2*sign*shift+6*heel)+fall*72;
        r[j+1].Pitch-=boxing*(12+8*heel)+fall*52;
        r[14+side]=FRotator(side?-15*reach:-12*attack,0,sign*5*breath);
    }
    const auto frame=Rotary(0,face);
    const FVector at=Pos(position,mountLift)+frame.RotateVector(FVector(.038*attack-.04*flinch,.058*shift,.019*step-.026*heel-.017*flinch-.73*fall))*size;
    ReliquaryPose(pose,AsterBind,at,face,size,boxing>.01f||InDraw()||mountLift>0);
    // Eyes are seated on the modeled orbits. A brief closing blink, iris
    // saccades and an asymmetrical brow move independently of the head.
    const auto& head=pose.Rotation[2];
    const auto& skull=pose.At[2];
    if(FVector::DistSquared(Lens->GetActorLocation()*.01,skull)<FMath::Square(10.*size)){
        const float cycle=FMath::Fmod(Time+.15f*FMath::Sin(Time*.44f),3.97f);
        const float blink=FMath::Max(1-FMath::SmoothStep(.008f,.092f,FMath::Abs(cycle-2.72f)),flinch*.93f);
        const float gaze=.0012f*FMath::Sin(2.8f*Time)+.00057f*FMath::Sin(5.2f*Time);
        const auto ripple=Rotary(-1.28f*breath+1.6f*impact,1.83f*glance);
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
    if(drink>.02f)Emit("RPotion",pose.At[15]+FVector(0,0,.099)*size,Rotary(-112*drink,face),size);
    if(smoke>.01f){
        const auto& mouth=pose.At[2];
        const bool out=InDraw()&&Bout.stage==FLastDraw::Hold&&Bout.age>=Bout.delay;
        DrawBriar(mouth+head.RotateVector(FVector(.106,-.015,.074))*size,head*Rotary(-7+2*breath,-12),size,out?0.f:1.f);
    }
    if(attack>.01f&&boxing<.01f&&drink<.01f&&smoke<.01f){
        const FVector hand=pose.At[14]+frame.RotateVector(FVector(.17,0,.03))*size;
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
void AdventureGates(bool meadow){
    const auto& arena=G.arena();
    for(int j=0;j<arena.roomCount;j++){
        const auto& hole=arena.seals[j].holes[0];
        const V p={hole.x,hole.z};
        const FRotator turn(0,hole.vertical?90:0,0);
        const FVector scale(hole.w/4.4f,1,meadow?.81:1);
        const bool open=(G.opened&(1<<j))!=0;
        const bool ready=!open&&j==(meadow?G.meadowStage:G.chapter)&&G.clueGiven;
        Put("RArc",Pos(p),turn,scale);
        if(open)continue;
        Put("RSeal",Pos(p,-.06f),turn,scale);
        const auto latch=Pos(p,2.07f*scale.Z);
        const FQuat ring=Rotary(90,turn.Yaw,Time*38);
        Emit("RArmillary",latch,ring,.545f);
        Emit(ready?"RJade":"RScarlet",latch,Rotary(0,Time*65),.267f);
        if(ready)Emit("RJadeRing",latch,ring,.67f+.052f*FMath::Sin(Time*6));
    }
}
void StarlingGarden(){
    ReliquarySky(0);
    Put("RMeadow",FVector::ZeroVector);
    Put("RThatch",FVector::ZeroVector);
    FRandomStream rng(34124);
    for(int i=0;i<116;i++){
        const V p={rng.FRandRange(-23,23),rng.FRandRange(-23,23)};
        const FRotator rot(0,131*i,0);
        const float sz=rng.FRandRange(.55f,1.26f);
        Put("RPoppies",Pos(p),rot,FVector(sz));
    }
    for(int edge=0;edge<4;edge++){
        for(int i=0;i<16;i++){
            const auto d=Forward(90*edge);
            const V across={-d.z,d.x};
            const V edgePoint=d*24.35f+across*(3*i-22.5f);
            Put("RHedge",Pos(edgePoint,-.16f),FRotator(0,90*edge,0),FVector(1.12,1,.69));
            const V treePoint=edgePoint+d*rng.FRandRange(2.1f,6.26f);
            Put(i%3==0?"RAutumn":i%3==1?"ROak":"RFir",Pos(treePoint,-.53f),FRotator(0,97*i+edge*13,0),FVector(rng.FRandRange(.85f,1.98f)));
        }
    }
    for(const V sign:Night::meadowSigns){
        for(int side:{-1,1})ReliquaryFlame(sign+V{1.17f*side,0},.48f);
        Put("RPlanter",Pos(sign));
    }
    const V entrance=Night::meadowEntrance;
    Put("RArc",Pos(entrance+V{0,1.22f}),FRotator::ZeroRotator,FVector(.87,1.37,.97));
    Put("RDark",Pos(entrance+V{0,2.17f},-.14f),FRotator::ZeroRotator,FVector(.32,5.3,5.04));
    for(int side:{-1,1}){
        Put("RCrags",Pos(entrance+V{side*3.86f,1.96f}),FRotator(0,side*39,0),FVector(1,1,2.1));
        ReliquaryFlame(entrance+V{side*2.14f,-.94f});
    }
    if(G.meadowStage==3&&G.clueGiven)ReliquaryStar(entrance,1.83f,"RJade",1.38f);
    // The kingfishers circle the next seal or the safe-line crossing.
    V guide={-13,10};
    if(G.meadowStage==3)guide=entrance;
    else if(G.meadowStarted||G.meadowStage){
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
void DrownedVault(){
    const auto& a=G.arena();
    Put("RVaultFloor",FVector::ZeroVector);
    // Saint reliefs repeat the celestial gate silhouette in the opening and
    // final rooms. Cool light visibly spills downwards from the central stone.
    for(int chamber=0;chamber<2;chamber++){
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
    if(!Lens||Lens->GetActorLocation().Z<800){
        Put("RCeiling",FVector(0,0,10.1));
        for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++)
            Put("RFangs",FVector(7*j,7*i,9.22),FRotator(0,i*133+62*j,0),FVector(1.75,1.75,1));
    }
    for(int j=0;j<4;j++){
        const V d=Forward(90*j),t={-d.z,d.x};
        for(int i=0;i<16;i++){
            const V p=d*24.3f+t*(3*i-22.5f);
            Put("RBrick",Pos(p),FRotator(0,90*j,0),FVector(1.01,1,1.48));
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
            case 20:Put("RColumn",Pos(p),FRotator::ZeroRotator,FVector(1.33,1.33,.35));ReliquaryStar(p,3.63f,"RJade",3.44f);break;
            default:Put("RColumn",Pos(p),FRotator::ZeroRotator,FVector(b.w/1.4,b.w/1.4,b.h/5.5));break;
        }
    }
    Put("RLibrary",Pos({0,-23.1f}),FRotator(0,180,0));
    for(int side:{-1,1}){
        Put("RLibrary",Pos({6.71f*side,-10.9f}),FRotator(0,-90*side,0),FVector(.77,.82,1));
        Put("RSkulls",Pos({-16.f+3.28f*side,-23.1f}),FRotator(0,-90,0),FVector(.6f,.76f,1.15f));
    }
    for(int i=-2;i<=2;i++){
        Put("RPool",Pos({i*.85f,12+i*3.4f}),FRotator(0,127*i,0),FVector(1.55,1.2,1));
        if(i)ReliquaryFlame({-16+i*2.f,11.5f});
    }
    Put("RChest",Pos(a.chest),FRotator(0,-29,0));
    ReliquaryStar(a.chest,1.37f,"RHoney",.67f);
    for(int j=0;j<2;j++){
        const auto p=j?a.relic:a.altar;
        Put("RBrazier",Pos(p));
        if(!(G.blessings&(1<<j)))ReliquaryStar(p,1.88f,j?"RAmethyst":"RJade");
    }
}

#include "ReliquaryCamera.inl"
void AsterConversation(FVector& eye,FVector& target,float& fov)const{
    const auto shot=FReliquaryCamera::frame(G);
    eye=Pos(shot.eye,shot.high);target=Pos(shot.target,shot.look);fov=shot.lens;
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
    Crown[FMath::Clamp(b.round,0,5)]=Pos(b.p,2.12f*size);
    if(G.duelPhase==1){
        for(int j=0;j<3;j++)
            Emit("RJadeRing",Pos(b.p,(.3f+.45f*j)*size),Rotary(8*FMath::Cos(Time*6+j),Time*120),(.5f+.29f*drink)*size);
    }
    if(G.mirrorActive>0||G.mirrorWindup>0){
        const float d=size*(G.mirrorActive>0?.78f:.48f);
        for(int j=0;j<3;j++)
            Emit("RJadeRing",Pos(b.p,1.03f*size),Rotary(60,Time*133+120*j),d);
    }
    for(const auto& shot:G.reflections)if(shot.active){
        const auto at=Pos(shot.p,1.15f);
        Emit("RJade",at,Rotary(90,Yaw(shot.to-shot.from)),.246f);
        Emit("RAmethystRing",at,Rotary(90,Yaw(shot.to-shot.from)),.206f);
    }
    if(priming||firing){
        if(G.attackKind==0){
            const float yaw=Yaw(b.aim);
            const V side={b.aim.z,-b.aim.x};
            for(int j=0;j<15;j++){
                const float along=(j+.5f)*b.breathLength/15;
                const V p=b.p+b.aim*along;
                for(int edge:{-1,1})
                    Put("RScarlet",Pos(p+side*(edge*.9f),.055f),FRotator(90,yaw,0),FVector(.048,.072,.035*b.breathLength));
                if(firing)Put("RAmethyst",Pos(p,.74f+.21f*FMath::Sin(Time*29+j)),FRotator(90,yaw,0),FVector(.68,.86,.091*b.breathLength));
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
            const auto axis=Rotary(90,Yaw(b.dir),Time*60);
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
            Put(meadow?"RHedge":"RBrick",Pos(p,meadow?-.07f:0.f),FRotator(0,vertical?90:0,0),FVector(1,length/(3*n)+.015,1));
        }
    }
    AdventureGates(meadow);
    for(int slot=0;slot<Night::MaxDead;slot++)
        if(G.dead[slot].hp>0&&AdventureFoe(slot))DrawReliquaryFoe(slot);
    if(!meadow)DrawReliquaryDuel();
}

UPointLightComponent* VaultLight[3]={};
void UpdateVaultLights(){
    const bool active=!Menu&&G.adventure&&!G.meadowActive&&!InSky();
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
    const V hero=G.party[Seat].p;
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
    const bool close=last&&(Bout.stage<=FLastDraw::Smoke||Bout.boxing());
    key(0,close?V{-.79f,Bout.boxing()?1.52f:-1.46f}:focus+front*2.4f+side*1.35f,top,FLinearColor(1,.654f,.451f),last?7400:4400);
    key(1,focus-front*1.3f-side*1.6f,top,FLinearColor(.14f,.7f,1),1950);
    key(2,hero+V{1,-1},2.9f,FLinearColor(.75f,.43f,1),910);
}
