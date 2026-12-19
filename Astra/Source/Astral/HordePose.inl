// Native undead use the twelve articulated sections of their Blender rigs. Attack pose
// keys are timed to the simulation contact tick, independent of frame rate.
void HordePose(int slot,int model,const Night::Actor& a,const FQuat& facing,
               float scale,float anim,float variation,float climb,
               bool diver,float toll,float impact,const FVector2D& incoming,float height,
               const FVector2D& surface)
{
    const auto* b=Bind[model];
    const bool brute=model==6,runner=model==5,second=a.mind.combo!=0;
    const float stagger=FMath::SmoothStep(0.f,.24f,a.staggerLeft);
    const float wind=a.mind.swipeLeft>0?FMath::Clamp(1.f-a.mind.swipeLeft/Sim::swipeWindup(a),0.f,1.f):0.f;
    const float post=FMath::Clamp(1.f-a.casting/Sim::SwipeRecovery,0.f,1.f);
    const float active=(1-stagger)*(1-toll);
    const float contact=FMath::SmoothStep(brute?.69f:.6f,1.f,wind);
    const float prepare=FMath::SmoothStep(0.f,.52f,wind)*(1-contact)*active;
    const float cut=(wind>0?contact:1-FMath::SmoothStep(.04f,.37f,post))*active;
    const float recoil=wind>0?0.f:FMath::SmoothStep(.04f,.37f,post)*(1-FMath::SmoothStep(.37f,1.f,post))*active;
    const float attack=prepare+cut+recoil;
    const float reach=cut+.62f*recoil;
    const float lead=second?-1.f:1.f;
    const bool overhead=brute&&!second;
    const float force=impact*(brute?.67f:1.f)*(1-.65f*attack);
    const float high=FMath::SmoothStep(.52f,.9f,height);
    const float low=1-FMath::SmoothStep(.22f,.51f,height);
    const float push=float(incoming.X)*force;
    const float spill=float(incoming.Y)*force;
    const float torque=float(surface.X*incoming.Y-surface.Y*incoming.X)*force;
    const auto& travel=HordeTravel[slot];
    const float phase=travel.Phase;
    const float walk=travel.Weight*(1-attack)*(1-stagger);
    const float sideways=travel.Across*walk;
    const float turn=travel.Turn*(1-attack);
    // A shove first pulls the hips clear of the feet. One leg catches the
    // landing while the trailing boot drags, then the body settles over it.
    const float age=travel.ShoveAge;
    const float brace=FMath::SmoothStep(0.f,.072f,age)*(1-FMath::SmoothStep(.148f,.37f,age));
    const float land=FMath::SmoothStep(.10f,.24f,age)*(1-FMath::SmoothStep(.24f,.49f,age));
    const float skid=brace-.45f*land;
    const float kickX=travel.ShoveX,kickY=travel.ShoveY;
    const float intensity=FMath::Max(FMath::Abs(kickX),FMath::Abs(kickY));
    const float brake=travel.Brake*(1-attack);
    const float breath=FMath::Sin(anim*(runner?3.88f:brute?2.17f:2.66f));
    // A trailing leg gives the walkers an asymmetric limp. The heavier gait
    // shifts over the supporting foot. Runners drive the opposing shoulder.
    const float cycle=phase+(runner?0.f:brute?.065f:.19f)*FMath::Sin(phase);
    const float swing=FMath::Sin(cycle)*walk*travel.Ahead;
    const float load=FMath::Cos(cycle)*walk;
    const float transfer=(brute?.056f:runner?.018f:.036f)*load;
    // The leading shoulder tugs the looser joints on a delay. A single
    // late recoil gives ordinary walkers a hitch while the heavy guard
    // nods into its leading step. Suppress these details during telegraphs.
    const float trailing=FMath::Sin(cycle-.64f)*walk*travel.Ahead;
    const float hitch=FMath::Square(FMath::Max(0.f,trailing))*(1-stagger);
    const float gather=prepare*(overhead?-.065f:-.045f);
    const float drive=reach*(runner?.26f:brute?(second?.255f:.128f):.19f);
    const float advance=gather+drive+.05f*push+.069f*kickX*skid+.043f*brake;
    const float lateral=transfer+.05f*spill+.027f*lead*(prepare-reach)+.035f*sideways+.074f*kickY*skid;
    const float fold=.094f*land*intensity+.056f*brake+.025f*FMath::Abs(sideways)+.135f*stagger+.082f*force*low+.039f*toll+
        prepare*(overhead?-.016f:runner?.09f:.043f)+reach*(overhead?.116f:brute?.184f:.049f);
    const float lean=(runner?-15.f:brute?-6.f:-11.f)+(runner?-15.f:brute?-5.f:-7.f)*walk*travel.Ahead
        +breath*1.52f+FMath::Abs(load)*3.f-(brute?3.1f:runner?1.9f:5.8f)*hitch-37.f*stagger-14.f*toll-24.f*climb
        +(overhead?18.f:runner?-6.f:9.f)*prepare-(overhead?33.f:brute?27.f:runner?14.f:16.f)*reach
        -(19.f+high*6.f)*push-9.f*low*force-15.f*kickX*skid-7.f*brake;
    const float twist=lead*((overhead?5.f:brute?46.f:36.f)*prepare
        -(overhead?2.f:21.f)*cut-(overhead?1.f:37.f)*recoil)
        +swing*(runner?14.f:brute?7.f:10.f)+26.f*torque+9.f*turn-11.f*sideways-12.f*kickY*skid;
    const float roll=variation*3.f-load*(brute?6.f:3.f)+spill*20.f
        +lead*(overhead?0.f:9.f)*(prepare-recoil)-stagger*11.f+7.f*sideways+5.f*turn+16.f*kickY*skid;
    // The Starling dead negotiate grass hummocks and the bank of the brook.
    // Probe a stride in advance so the leading toe rises before meeting a hill,
    // counter-roll across slopes and catch the downhill step with the arms.
    float grade=0,crossGrade=0,dragBeat=0;
    if(G.adventure&&G.meadowActive){
        const auto direction=facing.GetForwardVector();
        const Night::V ahead={float(direction.Y),float(-direction.X)};
        const Night::V right={-ahead.z,ahead.x};
        grade=walk*(AdventureHeight(a.p+ahead*.5f)-AdventureHeight(a.p-ahead*.5f));
        crossGrade=walk*(AdventureHeight(a.p+right*.5f)-AdventureHeight(a.p-right*.5f));
        dragBeat=FMath::Square(FMath::Max(0.f,FMath::Sin(phase+.49f*variation)))*walk;
    }
    const FQuat torso=Rotary(lean-31*grade-4.7f*dragBeat,twist+3.1f*dragBeat,roll+36*crossGrade);
    const FQuat chest=facing*torso;

    // Feet follow a linear support stroke and an eased return on the same
    // clock as the arms. The limp affects toe lift, head and weight, never
    // the speed of the contact patch against the floor.
    const float ground=Height(a.p);
    const auto terrain=[&](float x,float y){
        const FVector delta=facing.RotateVector(FVector(x,y,0)*scale);
        const Night::V sample={a.p.x+float(delta.Y),a.p.z-float(delta.X)};
        return FMath::Clamp((Height(sample)-ground)/scale,-.24f,.24f);
    };
    const float slopeX=terrain(.28f,0)-terrain(-.28f,0);
    const float slopeY=terrain(0,.24f)-terrain(0,-.24f);
    const bool banked=FMath::Abs(slopeX)+FMath::Abs(slopeY)>.0001f;
    const float pitch=banked?FMath::RadiansToDegrees(FMath::Atan2(slopeX,.56f)):0.f;
    const float bankAngle=banked?FMath::RadiansToDegrees(FMath::Atan2(-slopeY,.48f)):0.f;
    // A low crouch absorbs the impact. Reduce the recovery leg's roll so
    // the trailing boot lifts from its toe and presents the heel first.
    const float transferZ=(load*load-.5f*walk)*(runner?-.028f:.018f);
    float pelvis=-fold-.028f+.005f*breath-.053f*walk+transferZ-
        .28f*(FMath::Abs(slopeX)+FMath::Abs(slopeY));
    float target[2],across[2],ankle[2],femur[2];
    FQuat boots[2],thigh[2],shin[2];
    FVector jointKnee[2];
    const FWizardSteps steps{travel.Duty,travel.Stride,0};
    const float stride=travel.Stride*FMath::SmoothStep(0.f,.23f,walk)*(1-attack)*(1-stagger);
    for(int k=0;k<2;++k){
        const float side=k?-1.f:1.f;
        const int leg=6+2*k;
        const auto gait=steps.At(phase,k);
        const float planted=side*(.066f+.032f*variation+.032f*stagger);
        const bool catches=side*(FMath::Abs(kickY)>.12f?kickY:kickX)>0;
        const float stumble=catches?.25f*land-.102f*brace:-.17f*brace;
        const float catchLift=catches?.145f*brace:.094f*land;
        const float reachStep=gait.Stroke*stride;
        const float foot=reachStep*travel.Ahead+(1-walk)*planted+kickX*stumble;
        const float stance=(brute?.217f:runner?.157f:.148f)+.09f*FMath::Abs(sideways);
        const float lateralStep=reachStep*travel.Across+kickY*stumble;
        const float sideFoot=side*FMath::Max(brute?.125f:.087f,stance+side*lateralStep);
        const float lift=gait.Clearance*walk*(runner?.188f:brute?.106f:k?.061f:.117f)
            +climb*(k?.122f:.39f)+catchLift*intensity
            +gait.Clearance*(.42f*FMath::Max(0.f,grade)+.19f*FMath::Max(0.f,side*crossGrade));
        target[k]=foot-advance;
        across[k]=sideFoot-float(b[leg].Y)-lateral;

        // The two points beneath the tread in drowned.salt_boot fit to
        // the hill. Reuse the flat ground result for a stationary foot.
        const float curl=(runner?42.f:brute?21.f:30.f)*gait.Roll*walk;
        boots[k]=Rotary(pitch-curl-17.f*catchLift*intensity,0,bankAngle);
        float seat=.116f;
        if(curl!=0||banked||catchLift*intensity>0){
            seat=-1;
            for(float edge:{brute?-.069f:-.03f,brute?.228f:.18f}){
                const auto q=boots[k].RotateVector(FVector(edge,0,-.116f));
                const float floor=banked?terrain(foot+float(q.X),sideFoot+float(q.Y)):0.f;
                seat=FMath::Max(seat,floor-float(q.Z));
            }
        }
        ankle[k]=.002f+seat+lift;
        femur[k]=float((b[leg+1]-b[leg]).Size());
        const float len=femur[k]+float(b[leg+1].Z)-HordeAnkle;
        const float limit=FMath::Sqrt(FMath::Max(.01f,len*len-target[k]*target[k]-across[k]*across[k]));
        pelvis=FMath::Min(pelvis,ankle[k]+limit-float(b[leg].Z)-.003f);
    }
    for(int k=0;k<2;++k){
        const int j=6+2*k;
        const float down=FMath::Max(.122f,float(b[j].Z)+pelvis-ankle[k]);
        const float dx=target[k],length=float(b[j+1].Z)-HordeAnkle;
        const float span=FMath::Sqrt(down*down+across[k]*across[k]);
        const float aim=FMath::Atan2(dx,span);
        const float bend=FMath::Acos(FMath::Clamp((dx*dx+span*span-femur[k]*femur[k]-length*length)/(2*femur[k]*length),-1.f,1.f));
        const float hip=aim+FMath::Atan2(length*FMath::Sin(bend),femur[k]+length*FMath::Cos(bend));
        const FQuat bank=Rotary(0,0,FMath::RadiansToDegrees(FMath::Atan2(-across[k],down)));
        // The source femurs splay differently. Rotate each leg into its
        // bend plane before fitting it to the target on the bank.
        const FVector bone=b[j+1]-b[j];
        const float splay=FMath::RadiansToDegrees(FMath::Atan2(float(bone.Y),-float(bone.Z)));
        thigh[k]=bank*Rotary(FMath::RadiansToDegrees(hip))*Rotary(0,0,splay);
        shin[k]=bank*Rotary(FMath::RadiansToDegrees(hip-bend));
        jointKnee[k]=b[j]+thigh[k].RotateVector(bone);
    }
    const FVector root=Pos(a.p,a.entryLift-Weave.WhirlpoolDepth(G,a)+scale*pelvis);
    const FVector offset(advance,lateral,0);
    const auto world=[&](const FVector& local){return root+facing.RotateVector((local+offset)*scale);};
    const auto upper=[&](int j){return world(b[0]+torso.RotateVector(b[j]-b[0]));};
    EmitHorde(slot,0,Part[model][0],world(b[0]),chest,scale);
    const float lookAround=a.mind.victim<0?FMath::Sin(anim*1.13f)*17.f:load*2.f;
    const FQuat head=chest*Rotary(-lean*.68f-35.f*stagger+breath*2.f-high*push*25.f+grade*36+5*dragBeat-4.f*hitch-4.1f*brake,
        -twist*.73f+lookAround+high*spill*22.f+turn*12.f,-roll*.5f+variation*7.f+spill*high*15.f+(runner?1.7f:brute?2.f:5.8f)*trailing);
    const FVector crown=upper(1);
    EnemyCrown[slot]=crown+FVector(0,0,scale*(diver?.77:.52));
    EmitHorde(slot,1,Part[model][1],crown,head,scale);
    if(diver){
        Emit("ADiver",crown,head,scale);
        Emit("AToll",crown,head,scale*(1.f+toll*.1f));
    }else{
        Emit(Crest[model-4],crown,head,scale);
        Emit(EyesOfDead[model-4],crown,head,scale);
    }
    for(int k=0;k<2;++k){
        const float side=k?-1.f:1.f;
        const int j=6+2*k;
        EmitHorde(slot,j,Part[model][j],world(b[j]),facing*thigh[k],scale);
        EmitHorde(slot,j+1,Part[model][j+1],world(jointKnee[k]),facing*shin[k],scale);

        const auto shoe=jointKnee[k]+shin[k].RotateVector(FVector(0,0,HordeAnkle-b[j+1].Z));
        EmitHorde(slot,10+k,DeathBoots[model-4][k],world(shoe),facing*boots[k],scale);

        // Wind up on one side, pass through centre on contact, carry momentum
        // across the ribs. The opposite arm counterbalances the striking hand.
        const int armIndex=2+2*k;
        const bool strike=overhead||side==lead;
        const float swingArm=side*(.64f*swing+.36f*trailing)*(runner?46.f:brute?23.f:k?14.f:22.f);
        const float rest=(runner?29.f:brute?13.f:k?30.f:53.f)+variation*side*10.f+breath*2.5f;
        const float liftArm=overhead?147.f:strike?(brute?76.f:runner?42.f:94.f):42.f;
        const float releaseArm=overhead?89.f:strike?(brute?88.f:102.f):12.f;
        const float settle=overhead?58.f:strike?77.f:27.f;
        const float wound=FMath::Max(0.f,side*float(surface.Y))*force;
        const float shoulder=rest*(1-attack)+swingArm+prepare*liftArm+cut*releaseArm+recoil*settle
            +toll*55.f+climb*42.f-stagger*31.f+force*10.f-wound*27.f-grade*47+side*11*dragBeat;
        const float elbow=(runner?61.f:brute?24.f:33.f)*(1-attack)+prepare*(strike?39.f:57.f)
            +cut*(strike?3.f:32.f)+recoil*22.f+load*side*5.f+(runner?18.f:brute?6.f:10.f)*FMath::Max(0.f,side*trailing)+force*low*31.f-wound*12.f;
        const float outward=(runner?7.f:brute?13.f:10.f)*(1-attack)+force*18.f+wound*23.f+
            (overhead?6.f:24.f)*prepare+(strike?5.f:19.f)*reach
            +FMath::Abs(sideways)*(side*sideways>0?18.f:8.f)+21.f*intensity*brace+12.f*brake
            +FMath::Max(0.f,-side*crossGrade)*75;
        const float sweep=side*(overhead?-9.f:strike?prepare*24.f-cut*9.f-recoil*25.f:reach*28.f);
        const FQuat arm=chest*Rotary(shoulder,sweep,-side*outward);
        const FQuat fore=arm*Rotary(elbow,-side*(12.f+reach*6.f),side*outward*.42f);
        const FVector joint=upper(armIndex);
        EmitHorde(slot,armIndex,Part[model][armIndex],joint,arm,scale);
        EmitHorde(slot,armIndex+1,Part[model][armIndex+1],
            joint+arm.RotateVector((b[armIndex+1]-b[armIndex])*scale),fore,scale);
    }
}
