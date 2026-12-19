// Stormflight. Mesh origins are the actual local shoulder, hock, poll and
// fetlock sockets in mounts.py. Riders sit at +1.52 m above the hoof plane.
void LoadMountArt(){Bank(TEXT("mounts"));Bank(TEXT("stormcell"));}

void DrawUnicorn(FVector center,FRotator angles,bool cursed,float speed,float wingBeat,float stride,int riderIndex=-1){
    const FQuat root=angles.Quaternion();
    const float flight=FMath::Clamp(speed,0.f,1.f);
    const float bank=FMath::Clamp(float(angles.Roll)/33.f,-1.f,1.f);
    const float beat=wingBeat+(cursed?2.17f:0.f);
    const float sway=FMath::Sin(beat);
    const auto point=[&](const FVector& offset){return center+root.RotateVector(offset);};
    const auto joint=[&](const char* mesh,const FVector& at,const FQuat& q){
        Put(mesh,point(at),(root*q).Rotator());
    };
    Put(cursed?"MDABody":"MWHBody",center,angles);
    const FVector poll(.931,0,1.975);
    const FQuat nod=Rotary(2.8f*FMath::Sin(stride*.54f)-5.f*flight,-8*bank+2*FMath::Sin(stride*.31f));
    joint(cursed?"MDANeck":"MWHNeck",poll,nod);
    joint(cursed?"MDAStones":"MWHStones",poll,nod);
    joint(cursed?"MDAMane":"MWHMane",FVector(.688,0,1.774),
          Rotary(-2.f+flight*3*FMath::Cos(stride*1.21f),flight*7*FMath::Sin(stride*.83f)-5*bank));
    const FVector tail(-.95,0,1.382);
    const float fanOut=52-61*flight;
    joint(cursed?"MDATail":"MWHTail",tail,
          Rotary(fanOut+6*FMath::Cos(beat-.7f),7*FMath::Sin(beat*.84f)-19*bank,5*sway));
    joint(cursed?"MDASilk":"MWHSilk",tail,
          Rotary(fanOut+7*FMath::Cos(beat-1.52f),10*FMath::Sin(beat*.84f-1.2f)-22*bank,8*sway));

    for(int side=-1;side<=1;side+=2){
        const bool left=side<0;
        // Tuck the carpi, stretch the opposing hind leg back and sweep
        // the hooves as the mount banks. The lower joint moves in the
        // rotated frame of the upper joint throughout the racing gallop.
        for(int k=0;k<2;k++){
            const bool hind=k!=0;
            const float phase=stride+.84f*side+(hind?2.46f:0.f);
            const FVector hip(hind?-.74:.602,side*(hind?.219:.205),1.162);
            const FQuat upper=Rotary(flight*((hind?-32.f:39.f)+side*8.f+16*FMath::Sin(phase)));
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
        auto wing=[&](float phase,bool primaries){
            // The remiges turn over just after the leading edge. At rest,
            // sweep the wings back along the flanks, clear of the reins.
            const float tilt=flight*(4+21*FMath::Sin(phase))-(1-flight)*8;
            const float lag=primaries?flight*4.6f*FMath::Sin(phase-.87f):0.f;
            return Rotary(0,side*(71*(1-flight)+56*tuck))*Rotary(10-12*flight,0,-side*(tilt*(1-.6*tuck)+lag+30*tuck)-5*bank);
        };
        const auto pose=wing(beat,false),fan=wing(beat,true);
        const auto anchor=point(shoulder);
        const char* coverts=cursed?(left?"MDAWingL":"MDAWingR"):(left?"MWHWingL":"MWHWingR");
        const char* primary=cursed?(left?"MDAFanL":"MDAFanR"):(left?"MWHFanL":"MWHFanR");
        Put(coverts,anchor,(root*pose).Rotator(),span);
        Put(primary,anchor,(root*fan).Rotator(),span);

        // Reconstruct the wingtip at earlier phases rather than spawning
        // persistent particles. Seeking or restarting a replay is continuous.
        if(flight<.4f||ReduceMotion)continue;
        const int count=Fast?6:11;
        const FVector featherTip=FVector(-.419,side*2.736,.666)*span;
        FVector prev=anchor+(root*fan).RotateVector(featherTip);
        for(int i=1;i<=count;i++){
            const float q=float(i)/count;
            const auto stream=wing(beat-q*1.27f,true);
            const FVector next=point(shoulder+stream.RotateVector(featherTip)+
                FVector(-q*4.24*flight,bank*q*q*1.1,.13*q*FMath::Sin(beat+q*5)));
            const FVector delta=next-prev;
            const float r=.022f*flight*(1.04f-q);
            Put(cursed?"MDAWake":"MWHWake",.5*(prev+next),delta.Rotation(),FVector(delta.Size(),r,r));
            prev=next;
        }
    }
}
