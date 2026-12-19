// Stormflight. Mesh origins are the actual local shoulder, hock, poll and
// fetlock sockets in mounts.py. Riders sit at +1.52 m above the hoof plane.
void LoadMountArt(){Bank(TEXT("mounts"));Bank(TEXT("stormcell"));}

void DrawUnicorn(FVector center,FRotator angles,bool cursed,float speed,float wingBeat,float stride,int riderIndex=-1){
    const FQuat root=angles.Quaternion();
    const float flight=FMath::Clamp(speed,0.f,1.f);
    const float bank=FMath::Clamp(float(angles.Roll)/33.f,-1.f,1.f);
    const float beat=wingBeat+(cursed?2.17f:0.f);
    const float sway=FMath::Sin(beat);
    const auto motion=riderIndex>=0?FStormMotion::sample(Sky,riderIndex,ReduceMotion):FStormMotion::Beat{};
    const float pressure=motion.pressure,boost=motion.surge;
    const float drag=flight*(.62f*pressure+.8f*boost);
    const float buffet=ReduceMotion?0.f:drag*FMath::Sin(2.5f*beat);
    const bool watched=riderIndex==Seat||SharedRun();
    const auto point=[&](const FVector& offset){return center+root.RotateVector(offset);};
    const auto joint=[&](const char* mesh,const FVector& at,const FQuat& q){
        Put(mesh,point(at),(root*q).Rotator());
    };
    Put(cursed?"MDABody":"MWHBody",center,angles);
    const FVector poll(.931,0,1.975);
    const FQuat nod=Rotary(2.8f*FMath::Sin(stride*.54f)-5.f*flight-5.3f*boost+1.1f*buffet,-8*bank+2*FMath::Sin(stride*.31f));
    joint(cursed?"MDANeck":"MWHNeck",poll,nod);
    joint(cursed?"MDAStones":"MWHStones",poll,nod);
    // The eyes close about the horizontal line through the pupils.
    // Keep this motion in poll space so the narrow lids follow every nod.
    const float cycle=FMath::Fmod(Time+1.17f*(riderIndex+1),4.81f);
    const float blink=1-FMath::SmoothStep(.012f,.131f,FMath::Abs(cycle-1.8f));
    const auto gaze=point(poll+nod.RotateVector(FVector(.253,0,.004)));
    Put(cursed?"MDAGaze":"MWHGaze",gaze,(root*nod).Rotator(),FVector(1,1,1-.92*blink));
    joint(cursed?"MDAMane":"MWHMane",FVector(.688,0,1.774),
          Rotary(-2.f+flight*3*FMath::Cos(stride*1.21f),flight*7*FMath::Sin(stride*.83f)-5*bank));
    const FVector tail(-.95,0,1.382);
    const float fanOut=52-61*flight-5.6f*drag;
    joint(cursed?"MDATail":"MWHTail",tail,
          Rotary(fanOut+6*FMath::Cos(beat-.7f),7*FMath::Sin(beat*.84f)-19*bank-8*motion.slip,5*sway+7*buffet));
    joint(cursed?"MDASilk":"MWHSilk",tail,
          Rotary(fanOut+7*FMath::Cos(beat-1.52f),10*FMath::Sin(beat*.84f-1.2f)-22*bank-9*motion.slip,8*sway+12*buffet));

    for(int side=-1;side<=1;side+=2){
        const bool left=side<0;
        // Flapping panels are pinned at the rear saddle seams. The inside
        // hem lifts in a bank. Both sides trail the driver's acceleration.
        if(!Fast||watched||!Sky.flying()){
            const float lift=flight*(29+5*FMath::Sin(beat-.48f)+5*drag+4*side*bank);
            const auto drape=Rotary(-lift,3*side*flight*FMath::Sin(beat*1.4f),
                -side*(4+5*flight+4*FMath::Sin(beat+side*.54f))+bank*7.f);
            joint(cursed?(left?"MDALiveryL":"MDALiveryR"):(left?"MWHLiveryL":"MWHLiveryR"),
                  FVector(-.373,side*.347,1.323),drape);
        }
        // Tuck the carpi, stretch the opposing hind leg back and sweep
        // the hooves as the mount banks. The lower joint moves in the
        // rotated frame of the upper joint throughout the racing gallop.
        for(int k=0;k<2;k++){
            const bool hind=k!=0;
            const float phase=stride+.84f*side+(hind?2.46f:0.f);
            const float pull=FMath::Sin(phase)-.17f*FMath::Sin(2*phase);
            const float reach=hind?-12.f*boost:6.f*boost;
            const FVector hip(hind?-.74:.602,side*(hind?.219:.205),1.162);
            const FQuat upper=Rotary(flight*((hind?-32.f:39.f)+side*8.f+16*pull+reach),0,
                flight*(side*3.1f*pull+4.8f*bank));
            joint(hind?(cursed?"MDAHind":"MWHHind"):(cursed?"MDAFront":"MWHFront"),hip,upper);
            const FVector knee=hip+upper.RotateVector(FVector(hind?-.193:-.01,0,hind?-.59:-.659));
            const FQuat lower=upper*Rotary(flight*((hind?-20.f:-96.f)+15*FMath::Sin(phase-.8f)));
            joint(hind?(cursed?"MDAHock":"MWHHock"):(cursed?"MDAWrist":"MWHWrist"),knee,lower);
        }
        const FVector shoulder(.518,.235*side,1.354);
        // A neighbouring rider on the downstroke would otherwise pass
        // through the feathers. Tuck the inside wing and sweep it aft.
        float tuck=0;
        if(riderIndex>=0&&flight>0.f){
            for(int i=0;i<Sky.count;i++){
                if(i==riderIndex||Sky.players[i].hp<=0)continue;
                const FVector gap=SkyFeet[i]-center;
                const float lateral=float(gap.Y)*side;
                const float crowd=(1-FMath::SmoothStep(1.6f,6.4f,lateral))*
                    (1-FMath::SmoothStep(.2f,2.4f,float(FMath::Abs(gap.Z))))*
                    FMath::SmoothStep(-.75f,.55f,lateral);
                tuck=FMath::Max(tuck,crowd*flight);
            }
        }
        const FVector span(.66+.34*flight,(.56+.44*flight)*(1-.26*tuck),1.);
        struct FFeatherPlane { FQuat wing,fan;FVector base; };
        // Fan and wrist travel together around the carpometacarpal joint,
        // rather than swinging apart around separate shoulder sockets.
        const FVector wrist=FVector(-.119,side*1.22,.369)*span;
        auto plane=[&](float phase){
            const auto draw=FStormMotion::wing(phase,side,flight,bank,tuck,boost,ReduceMotion);
            const auto wing=Rotary(0,draw.sweep)*Rotary(draw.pitch,0,draw.tilt);
            const auto fan=wing*Rotary(draw.feather,draw.fan,draw.wrist);
            return FFeatherPlane{wing,fan,wing.RotateVector(wrist)-fan.RotateVector(wrist)};
        };
        const auto pose=plane(beat);
        const auto anchor=point(shoulder);
        const auto hand=point(shoulder+pose.base);
        const char* coverts=cursed?(left?"MDAWingL":"MDAWingR"):(left?"MWHWingL":"MWHWingR");
        const char* primary=cursed?(left?"MDAFanL":"MDAFanR"):(left?"MWHFanL":"MWHFanR");
        Put(coverts,anchor,(root*pose.wing).Rotator(),span);
        Put(primary,hand,(root*pose.fan).Rotator(),span);

        const FVector featherTip=FVector(-.262,side*2.926,.779)*span;
        const auto jewel=hand+(root*pose.fan).RotateVector(featherTip);
        Emit(cursed?"MDAWake":"MWHWake",jewel,root*pose.fan*Rotary(-4,side*96),
             (.55f+.56f*drag)*flight+.28f);

        // Reconstruct a tapered vortex from past feather-tip phases. Drift
        // charges amber at the banked wing. Release changes it to a cyan
        // jet, with no persistent particle pool or network state.
        if(flight<.35f||ReduceMotion)continue;
        const float charge=pressure*(.71f+.29f*side*bank);
        const int count=Fast||!watched?7:14;
        const FLinearColor azure(.22f,.78f,1.f,1),bronze(1,.43f,.07f,1),venom(.84f,.16f,1,1);
        const auto tint=cursed?venom:azure+(bronze-azure)*charge;
        const float flare=FMath::Max(charge,boost);
        const float light=ReduceFlashes?.43f:.86f;
        const float wakeLength=flight*(3.8f+charge*1.1f+boost*3.42f);
        const float radius=.027f+.059f*flare;
        for(int i=0;i<=count;i++){
            const float u=float(i)/count,taper=1-u,swirl=beat*1.74f-u*9.4f;
            const auto stream=plane(beat-u*(.61f+.4f*flare));
            const FVector air(-u*wakeLength,bank*u*u*1.34+motion.slip*u*.33,.12*u*FMath::Sin(beat+u*5));
            const auto at=point(shoulder+stream.base+stream.fan.RotateVector(featherTip)+air);
            const FVector normal=root.RotateVector(FVector(0,.53*FMath::Cos(swirl),1+.14*FMath::Sin(swirl)));
            const auto edge=normal*(radius*taper*flight);
            const FLinearColor glow(tint.R,tint.G,tint.B,taper*light*(.63f+.34f*flare));
            const FLinearColor clear(tint.R,tint.G,tint.B,0);
            Plasma.Vertex(at-edge,clear);Plasma.Vertex(at,glow);Plasma.Vertex(at+edge,clear);
            if(i)Plasma.Row(3);
            if(flare>.02f&&i%2&&watched&&!Fast){
                const float tt=FMath::Frac(u-beat*.17f);
                const FVector drift=root.RotateVector(FVector(.05,.15*FMath::Cos(swirl),.22*FMath::Sin(swirl)));
                Emit(boost>.1f?"RJade":"RHoney",at+drift*tt,Rotary(beat*36+i*23,side*19),.033f*flare*taper);
            }
        }
    }
}
