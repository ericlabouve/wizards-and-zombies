// Native undead use the ten rigid sections of their Blender rigs. Attack pose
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
    const float gather=prepare*(overhead?-.065f:-.045f);
    const float drive=reach*(runner?.26f:brute?(second?.255f:.128f):.19f);
    const float advance=gather+drive+.05f*push+.069f*kickX*skid+.043f*brake;
    const float lateral=transfer+.05f*spill+.027f*lead*(prepare-reach)+.035f*sideways+.074f*kickY*skid;
    const float fold=.094f*land*intensity+.056f*brake+.025f*FMath::Abs(sideways)+.135f*stagger+.082f*force*low+.039f*toll+
        prepare*(overhead?-.016f:runner?.09f:.043f)+reach*(overhead?.116f:brute?.184f:.049f);
    const float lean=(runner?-15.f:brute?-6.f:-11.f)+(runner?-15.f:brute?-5.f:-7.f)*walk*travel.Ahead
        +breath*1.52f+FMath::Abs(load)*3.f-37.f*stagger-14.f*toll-24.f*climb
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

    // Place the heel/toe along a near-linear ground stroke. Only the return
    // stroke lifts. Solve the shorter leg first by lowering the entire pelvis
    // until both boots can reach the sampled bank, then bend both knees.
    const float stride=travel.Stride*(1-attack)*(1-stagger);
    const float ground=Height(a.p);
    // Support vertices measured at the sole of each actors.bank shin.
    // The boot is rigidly joined to the shin, so the chain ends at the
    // toe while trailing and rolls over the heel on the leading step.
    const float toe=brute?.220f:runner?.175f:.177f;
    const float heel=brute?-.057f:runner?-.028f:-.025f;
    const float bootDepth=brute?.4681f:runner?.4233f:.4382f;
    float pelvis=-fold-.014f+.005f*breath-(runner?.045f:.016f)*load*load;
    float target[2],across[2],sole[2];
    bool banked=false;
    for(int k=0;k<2;++k){
        const float side=k?-1.f:1.f;
        const int leg=6+2*k;
        const float u=FMath::Frac((cycle+PI*.5f)/(2*PI)+.5f*k);
        const float trail=u<.5f?1.f-4.f*u:2.f*FMath::SmoothStep(.5f,1.f,u)-1.f;
        const float knee=u>.5f?FMath::Sin(PI*2.f*(u-.5f)):0.f;
        const float planted=side*(.066f+.032f*variation+.032f*stagger);
        const bool catches=side*(FMath::Abs(kickY)>.12f?kickY:kickX)>0;
        const float stumble=catches?.25f*land-.102f*brace:-.17f*brace;
        const float catchLift=catches?.145f*brace:.094f*land;
        const float reachStep=trail*stride*FMath::SmoothStep(0.f,.28f,walk);
        const float foot=reachStep*travel.Ahead+(1-walk)*planted+kickX*stumble;
        // No crossing the shin on a tight lateral shuffle. Include the
        // lateral contact in the bank height probe and the reach solve.
        const float lateralStep=reachStep*travel.Across+side*.047f*FMath::Abs(sideways)+kickY*stumble;
        const float sideFoot=side*FMath::Max(.101f,side*(float(b[leg+1].Y)+lateralStep));
        const float lift=knee*knee*walk*(runner?.205f:brute?.111f:k?.067f:.119f)
            +climb*(k?.122f:.39f)+catchLift*intensity
            +knee*knee*(.42f*FMath::Max(0.f,grade)+.19f*FMath::Max(0.f,side*crossGrade));
        const FVector delta=facing.RotateVector(FVector(foot,sideFoot,0)*scale);
        const Night::V sample={a.p.x+float(delta.Y),a.p.z-float(delta.X)};
        target[k]=foot-advance;
        across[k]=sideFoot-float(b[leg+1].Y)-lateral;
        const float slope=FMath::Clamp(Height(sample)-ground,-.18f,.18f);
        banked|=FMath::Abs(slope)>.001f;
        sole[k]=lift+slope/scale;
        const float len=float(b[leg].Z-b[leg+1].Z)+bootDepth;
        const float limit=FMath::Sqrt(FMath::Max(.01f,len*len-target[k]*target[k]-across[k]*across[k]))-len;
        pelvis=FMath::Min(pelvis,sole[k]+limit-.006f);
    }
    FQuat thigh[2],shin[2];
    FVector jointKnee[2];
    float settleHeight=-1.f;
    for(int k=0;k<2;++k){
        const int j=6+2*k;
        const float femur=float(b[j].Z-b[j+1].Z);
        const float down=FMath::Max(.14f,float(b[j].Z)+pelvis-sole[k]);
        const float dx=target[k];
        const float span=FMath::Sqrt(down*down+across[k]*across[k]);
        const float aim=FMath::Atan2(dx,span);
        const float bend=FMath::Acos(FMath::Clamp((dx*dx+span*span-femur*femur-bootDepth*bootDepth)/(2*femur*bootDepth),-1.f,1.f));
        const float hip=aim+FMath::Atan2(bootDepth*FMath::Sin(bend),femur+bootDepth*FMath::Cos(bend));
        const FQuat bank=Rotary(0,0,FMath::RadiansToDegrees(FMath::Atan2(-across[k],down)));
        thigh[k]=bank*Rotary(FMath::RadiansToDegrees(hip));
        shin[k]=bank*Rotary(FMath::RadiansToDegrees(hip-bend));
        // Roll onto the toe as the shin rotates back. Applying this after
        // solving the ankle avoids switching between two different knee
        // solutions mid-step, which would cause a sudden snap at heel strike.
        jointKnee[k]=b[j]+thigh[k].RotateVector(b[j+1]-b[j]);
        const auto seat=[&](float edge){
            const FVector shoe=jointKnee[k]+shin[k].RotateVector(FVector(edge,0,-bootDepth));
            float slope=0;
            if(banked){
                const FVector delta=facing.RotateVector((shoe+FVector(advance,lateral,0))*scale);
                slope=FMath::Clamp(Height({a.p.x+float(delta.Y),a.p.z-float(delta.X)})-ground,-.22f,.22f)/scale;
            }
            settleHeight=FMath::Max(settleHeight,slope-pelvis-float(shoe.Z));
        };
        // On a bank the high end of a rigid shoe can be the one in
        // contact. Flat terrain only requires the lower edge.
        seat(hip<bend?toe:heel);
        if(banked)seat(hip<bend?heel:toe);
    }
    pelvis+=FMath::Max(0.f,settleHeight);
    const FVector root=Pos(a.p,a.entryLift-Weave.WhirlpoolDepth(G,a)+scale*pelvis);
    const FVector offset(advance,lateral,0);
    const auto world=[&](const FVector& local){return root+facing.RotateVector((local+offset)*scale);};
    const auto upper=[&](int j){return world(b[0]+torso.RotateVector(b[j]-b[0]));};
    EmitHorde(slot,0,Part[model][0],world(b[0]),chest,scale);
    const float lookAround=a.mind.victim<0?FMath::Sin(anim*1.13f)*17.f:load*2.f;
    const FQuat head=chest*Rotary(-lean*.68f-35.f*stagger+breath*2.f-high*push*25.f+grade*36+5*dragBeat,
        -twist*.73f+lookAround+high*spill*22.f+turn*12.f,-roll*.5f+variation*7.f+spill*high*15.f);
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

        // Wind up on one side, pass through centre on contact, carry momentum
        // across the ribs. The opposite arm counterbalances the striking hand.
        const int armIndex=2+2*k;
        const bool strike=overhead||side==lead;
        const float swingArm=side*swing*(runner?46.f:brute?23.f:16.f);
        const float rest=(runner?29.f:brute?13.f:k?30.f:53.f)+variation*side*10.f+breath*2.5f;
        const float liftArm=overhead?147.f:strike?(brute?76.f:runner?42.f:94.f):42.f;
        const float releaseArm=overhead?89.f:strike?(brute?88.f:102.f):12.f;
        const float settle=overhead?58.f:strike?77.f:27.f;
        const float wound=FMath::Max(0.f,side*float(surface.Y))*force;
        const float shoulder=rest*(1-attack)+swingArm+prepare*liftArm+cut*releaseArm+recoil*settle
            +toll*55.f+climb*42.f-stagger*31.f+force*10.f-wound*27.f-grade*47+side*11*dragBeat;
        const float elbow=(runner?61.f:brute?24.f:33.f)*(1-attack)+prepare*(strike?39.f:57.f)
            +cut*(strike?3.f:32.f)+recoil*22.f+load*side*5.f+force*low*31.f-wound*12.f;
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
