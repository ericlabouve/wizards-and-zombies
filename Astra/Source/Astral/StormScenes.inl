// Portal, summit and crash poses are sampled directly from the chapter
// clock. Joining a replay and skipping a scene need no particle history.
void SkyPursuit(){
    DrownedVault();
    const float t=Sky.age;
    BlackFoot=FVector(-12.8,16,0);
    const float separation=Sky.count>2?2.36f:2.86f;
    for(int i=0;i<Sky.count;++i){
        const float local=t-i*.113f;
        const double lane=16.+(i-(Sky.count-1)*.5)*separation;
        SkyFeet[i]=FVector(-15.6,lane,0);
        SkyRotations[i]=FRotator::ZeroRotator;
        const auto aperture=FVector(-12.27,lane,1.22);
        const float progress=FMath::SmoothStep(.43f,1.93f,local);
        const float scale=(Sky.count>2?.64f:.74f)*progress;
        if(scale>.001f){
            SkyPortalAt(aperture,scale,Sky.players[i].wizard);
        }
        const auto wand=WandPoint[i];
        const float energy=FMath::SmoothStep(.3f,.95f,local)*(1-FMath::SmoothStep(1.58f,2.4f,local));
        if((wand-SkyFeet[i]).SizeSquared()<12.&&energy>.01f){
            for(int k:{-1,1}){
                SkyCurl(wand,aperture,.124f*energy,.016f,scale*1.64f,k*PI*.5f+t*2.68f,
                        5.1f,Sky.players[i].wizard,.84f*energy);
            }
        }
    }
    SkyFoot=(SkyFeet[0]+SkyFeet[Sky.count-1])*.5;
}

void SkyDeparture(float t){
    const float rise=FMath::SmoothStep(1.98f,2.88f,t);
    const float lift=FMath::SmoothStep(2.94f,3.67f,t);
    const float soar=FMath::SmoothStep(3.31f,6.61f,t);
    const float flair=FMath::Sin(PI*rise);
    BlackFoot=FVector(4+soar*46,-2.5+soar*3.7,.61*lift+soar*16);
    const auto shift=FVector(0,-1.12*(1-rise),.63*rise+.26*flair);
    const FRotator cantor(lift*22-21*soar,4,-7*lift);
    DrawUnicorn(BlackFoot,cantor,true,lift,t*7,t*10);
    const auto mount=BlackFoot+cantor.RotateVector(shift);
    const auto threat=Forward(4-137*(1-rise));
    DrawAster({float(mount.Y),float(-mount.X)},threat,1,0,.49f*(1-rise),0,0,0,0,float(mount.Z));
    for(int i=0;i<Sky.count;i++){
        const float gate=1-FMath::SmoothStep(.28f,1.56f,t-i*.113f);
        if(gate>.01f)SkyPortalAt(FVector(-3.72,SkyFeet[i].Y-1.18,1.39),.872f*gate,Sky.players[i].wizard);
    }
    if(soar>0&&soar<.86f){
        const float strength=1-FMath::SmoothStep(.08f,.86f,soar);
        for(int k:{-1,1}){
            const auto start=BlackFoot+FVector(-.57,k*.31,1.);
            const auto end=start-FVector(soar*39,k*1.3+soar*1.8,14*soar);
            SkyCurl(start,end,.21f,0.18f,1.2f,t*1.31f+k*1.57f,5,3,strength);
        }
    }
}

void SkyImpact(float t){
    const float flight=FMath::Min(1.f,t/2.33f);
    const float tumble=FMath::SmoothStep(2.33f,3.62f,t);
    const float roll=FMath::SmoothStep(2.33f,3.85f,t);
    const float rise=FMath::SmoothStep(3.93f,5.45f,t);
    BlackFoot=FVector(-4+flight*9+tumble*1.86,-1.6,11*(1-flight*flight)+tumble*.61);
    const FRotator tilt(-39*flight*(1-tumble),18*tumble,tumble*88);
    DrawUnicorn(BlackFoot,tilt,true,1-FMath::SmoothStep(1.87f,2.65f,t),t*8,t*10);
    const auto thrown=BlackFoot+tilt.RotateVector(FVector(0,0,.64))*(1-roll);
    const float h=float(thrown.Z)-tumble*.61f+1.03f*FMath::Sin(PI*roll);
    const V at={float(thrown.Y)+roll*1.98f,float(-thrown.X)-2.77f*roll-.88f*rise};
    DrawAster(at,Forward(180*roll),1,.34f*rise*(1-rise),0,.17f*roll*(1-rise),0,0,0,h);
    if(t<2.38f)DrawSkyDragon(FVector(8+flight*7,7,14-19*flight*flight),FRotator(-41,0,t*91),1.34f,1,0);
    const float ash=t-2.33f;
    if(ash>0&&ash<1.55f){
        const float fade=1-FMath::SmoothStep(.74f,1.55f,ash);
        for(int i=0;i<(Fast?19:49);i++){
            const float angle=i*2.4f,u=ash*(1.f+i%6);
            const float height=FMath::Max(.04f,ash*(3+i%5-6*ash));
            const FVector atRock(5+u*FMath::Cos(angle)+1.25*ash,-1.6+u*FMath::Sin(angle),height);
            const FRotator spin(t*370,angle*68,t*158);
            const float size=fade*(.043f+i%6*.015f);
            Put(i%4?"SKDebris":"RJade",atRock,spin,FVector(size));
        }
    }
}
