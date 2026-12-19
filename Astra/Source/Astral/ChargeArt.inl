// The emitter rides the actual crystal (including first-person and mounted
// poses). During the release windup the gathered light stays in the hand.
float ChargeHeld(int who)const{
    if(who<0||who>=G.localPlayers||G.party[who].hp<=0||Cinema()||G.over||G.won)return 0.f;
    const auto& ps=G.player(who);
    const float held=FMath::Max(ps.primaryCharge,ps.bufferLeft>0?ps.bufferedCharge:0.f);
    const float stored=held>0?G.affordableCharge(who,held):0.f;
    return FMath::Max(stored,ps.windup>0&&ps.gestureSlot==0?ps.shotCharge:0.f);
}
static float ChargePose(float seconds){
    return FMath::SmoothStep(Sim::ChargeStart,Sim::ChargeStart+.31f,seconds)*
        (.58f+.42f*FMath::Clamp(seconds/Sim::MaxCharge,0.f,1.f));
}
static float ChargeForce(float seconds){
    return seconds<Sim::ChargeStart?0.f:.22f+.78f*FMath::Clamp(seconds/Sim::MaxCharge,0.f,1.f);
}
static const char* ChargePetal(int school){
    static const char* const names[]={"LD6","LCinder","LFrond","LObsidian"};
    return names[school&3];
}
static int ChargeAccent(int school){
    static const int tones[]={6,5,5,3};
    return tones[school&3];
}
// Two translucent hemispheres. At grazing angles a bright coloured rim
// separates the ball from the sky. The crystal stays visible inside it.
FLinearColor SparkColour(int school)const{
    const FLinearColor tints[]={{.075,.59,1},{1,.205,.029},{.09,.88,.37},{.57,.17,1}};
    return tints[school&3];
}
void Orb(FVector centre,float radius,int school,float opacity){
    if(radius<.003f)return;
    const FVector eye=Lens->GetActorLocation()*.01;
    const FVector normal=(eye-centre).GetSafeNormal();
    FVector x,y;normal.FindBestAxisVectors(x,y);
    const int steps=Fast?20:32;
    const FLinearColor dye=SparkColour(school);
    float speed=Time*(ReduceMotion?.65f:2.4f);
    for(int i=0;i<=16;i++){
        const float lat=i*PI/16,depth=-FMath::Cos(lat),r=FMath::Sin(lat);
        for(int j=0;j<=steps;j++){
            float theta=j*2*PI/steps;
            const float a=r*FMath::Cos(theta),b=r*FMath::Sin(theta);
            const float eddy=.5f+.5f*FMath::Sin(3*theta+lat*8+speed*1.6f+1.25f*FMath::Sin(2*theta-speed));
            const float gleam=depth>0?FMath::Max(0.f,1.f-7.f*(FMath::Square(a-.46f)+FMath::Square(b-.50f))):0;
            FLinearColor tint=FMath::Lerp(dye,FLinearColor::White,gleam*.87f+.18f*eddy);
            tint.A=opacity*(.073f+.11f*eddy*eddy+.64f*FMath::Pow(r,21.f)+.46f*gleam);
            Plasma.Vertex(centre+(x*a+y*b+normal*depth)*radius,tint);
        }
        if(i)Plasma.Row(steps+1);
    }
}
void GatherLight(int who){
    const float seconds=ChargeHeld(who);
    if(seconds<Sim::ChargeStart)return;
    const float q=FMath::Clamp(seconds/Sim::MaxCharge,0.f,1.f);
    const bool fp=who==Eyes;
    const float pulse=ReduceFlashes?1.f:1.f+.021f*FMath::Sin(6.f*Time);
    const float radius=(fp?(Focus?.052f:.076f):.33f)*(.19f+.81f*q)*pulse;
    Orb(WandPoint[who],radius,G.party[who].type,(ReduceFlashes?.61f:.92f)*FMath::SmoothStep(.19f,.33f,seconds));
}
// The same cast travels from the original wand socket to the resolved hit
// even during recoil. Narrow the helix at both ends, then vent on impact.
void ChargedShot(const FVector& source,const FVector& target,int school,int who,float force,float u){
    const FVector delta=target-source;
    const double distance=delta.Size();
    if(distance<.02)return;
    const FVector axis=delta/distance;
    FVector right,up;axis.FindBestAxisVectors(right,up);
    const auto radial=[&](float a){return right*FMath::Cos(a)+up*FMath::Sin(a);};
    const float strength=.34f+.66f*force;
    const float dim=(ReduceFlashes?.63f:1.f)*(who==Eyes?.80f:1.f);
    const float at=FMath::Min(1.f,u/.48f),fly=1.f-FMath::SmoothStep(.46f,.65f,u);
    const float width=(.055f+.134f*strength)*dim;
    const float distanceFraction=FMath::Min(.92f,float((3.f+4.f*strength)/distance));
    const float seed=school==3?-1.f:1.f;
    const auto face=FRotationMatrix::MakeFromZ(axis).Rotator();
    if(fly>.01f){
        FVector head=source+delta*at;
        const float r=width*fly*(.42f+.58f*FMath::Min(at*4.f,1.f));
        Orb(head,r*1.7f,school,dim);
        // Each school now launches its own sculpted missile rather than
        // tinting the tip. Emerge just beyond the first-person near plane.
        const float clear=who==Eyes?FMath::SmoothStep(.24f,1.48f,float(distance*at)):1.f;
        const float extent=r*clear;
        if(extent>.001f){
            FRotator spin=axis.Rotation();
            spin.Roll=seed*305*u;
            if(school==0){
                // Crystalline lance. Local +Z points down the trajectory.
                Put("FXGlacier",head-axis*extent*1.5,face,FVector(1.62,1.62,3.6)*extent);
            }else if(school==1){
                Put("FXBasalt",head,spin,FVector(2.22*extent));
                Put("FXTorch",head,FRotationMatrix::MakeFromZ(-axis).Rotator(),FVector(2,2,4.7)*extent);
            }else if(school==2){
                for(int j=0;j<3;j++){
                    const FVector side=radial(j*2*PI/3-u*11);
                    Put("FXFrond",head,(-axis+side*.47).Rotation(),FVector(2.8,1.73,2.15)*extent);
                }
            }else Put("FXLuna",head,spin,FVector(2.76*extent));
        }
        Put(Gems(school),head,face,FVector(r*.61,r*.61,r*2.15));
        const float tail=FMath::Max(0.f,at-distanceFraction*fly);
        Ray(source+delta*tail,head,school,dim*fly*(.55f+strength));
        for(int strand=0;strand<(school==0?3:2);strand++){
            FVector prev=head;
            for(int j=1;j<=10;j++){
                float v=j*.1f;
                float theta=strand*2*PI/(school==0?3:2)+seed*(v*4.6f-u*13.f);
                const FVector side=radial(theta);
                const float curl=school==0?.52f:school==2?1.2f:1.56f;
                FVector knot=head-delta*((at-tail)*v)+side*(curl*r*FMath::Sin(PI*v));
                Ray(prev,knot,school,dim*fly*(.46f+strength)*(1.06f-v));
                if((j&1)&&(!ReduceFlashes||j==3)){
                    auto turn=FRotationMatrix::MakeFromZ(axis+side*(school==2?1.46:.33)).Rotator();
                    Put(ChargePetal(school),knot,turn,FVector(.22,.22,school==1?1.38:.72)*r*(1.1f-v));
                }
                prev=knot;
            }
        }
    }
    if(u<.46f)return;
    const float v=(u-.46f)/.54f,fade=1-v;
    const float blast=(1-fade*fade)*(.36f+strength*.62f);
    // Impact emblems remain slender on taps. Full charges unfold to the
    // size of an enemy torso. Keep the centre clear for reading the hit.
    const float pulse=FMath::Sin(v*PI);
    const float stamp=(.17f+.68f*strength)*dim*pulse;
    if(stamp>.008f){
        if(school==0)Put("FXCompass",target-axis*.17,face,FVector(stamp));
        if(school==1)for(int j=0;j<5;j++){
            const FVector side=radial(j*2*PI/5+v);
            Put("FXTorch",target-axis*.15,FRotationMatrix::MakeFromZ(side-axis*.36).Rotator(),FVector(stamp));
        }
        if(school==2)Put("FXLotus",target-axis*.19,FRotationMatrix::MakeFromZ(-axis).Rotator(),FVector(stamp));
        if(school==3){
            FRotator spin=axis.Rotation();spin.Roll=180*v;
            Put("FXLuna",target-axis*.18,spin,FVector(stamp*1.31));
        }
    }
    Band(target,.06f+blast,school,face,fade*dim);
    for(int i=0;i<(Fast?7:13);i++){
        const FVector kick=radial(i*2.40f+v*seed*.39f)-axis*(.28f+.2f*FMath::Cos(i*4.f));
        const FVector pos=target+kick*(blast*(.58f+.48f*FMath::Sin(9.f*i)))+FVector(0,0,(school==1?.61f:.28f)*v-.41f*v*v);
        Put(i%4?ChargePetal(school):Gems(ChargeAccent(school)),pos,
            FRotationMatrix::MakeFromZ(kick).Rotator(),FVector(.29,.29,1.02)*fade*width);
    }
}
