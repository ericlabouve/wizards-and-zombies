// Local presentation clock, independent of combat time and the relay. The
// gallery can restart a practice cast without interrupting the speaking pose.
float ChantMix=0,ChantTime=0;
void TickChant(float dt){
    if((Menu&&!InGallery())||InGamePanel||InSky()||InDraw()||Cinema()||Passage()||
       G.over||G.won||G.party[Seat].hp<=0||G.mounted(Seat)||G.surfing(Seat)||G.soaring(Seat)){
        ChantMix=ChantTime=0;return;
    }
    const bool speaking=VoiceActive||(InGallery()&&Preview==TEXT("vaultvoice"));
    ChantMix=FMath::Clamp(ChantMix+(speaking?3.f:-3.f)*dt,0.f,1.f);
    ChantTime=ChantMix>0?ChantTime+dt*(ReduceMotion?.16f:1.f):0.f;
}
float ChantHeight()const{return .55f+(ReduceMotion?0.f:.07f*FMath::Sin(ChantTime*4));}
void ChantArms(const FVector* bind,int joint,float side,const FQuat& chest,FQuat& arm,FQuat& hand)const{
    // Rotate the actual shoulder and elbow pivots. The four costumes have
    // different authored elbow bends and hand offsets.
    const FVector upper=(bind[joint+1]-bind[joint]).GetSafeNormal();
    const FVector lower=(bind[joint==2?10:11]-bind[joint+1]).GetSafeNormal();
    const FVector reach=FVector(.13,side,-.23).GetSafeNormal();
    const FQuat raised=FQuat::FindBetweenNormals(upper,reach);
    const FVector palm=FVector(.22,side,.10+.05*FMath::Sin(ChantTime*4)).GetSafeNormal();
    const FQuat open=FQuat::FindBetweenNormals(raised.RotateVector(lower),palm)*raised;
    arm=FQuat::Slerp(arm,chest*raised,ChantMix);
    hand=FQuat::Slerp(hand,chest*open,ChantMix);
}
void PaintChant(const FVector& ground){
    const int start=Plasma.Points.Num();
    const float t=ChantTime,alpha=ChantMix*(ReduceFlashes?.43f:.88f);
    const FVector up=FVector::UpVector;
    auto radial=[](float a){return FVector(FMath::Cos(a),FMath::Sin(a),0);};
    auto stroke=[&](FVector point,FVector width,FLinearColor color,float gain,int step){
        color.A=0;Plasma.Vertex(point-width,color);
        color.A=alpha*gain;Plasma.Vertex(point,color);
        color.A=0;Plasma.Vertex(point+width,color);
        if(step)Plasma.Row(3);
    };
    // Three fine ground circles and a tilted gold halo follow the lift.
    const FLinearColor tones[]={{.17f,.89f,1},{.8f,.31f,1},{1,.55f,.16f},{1,.86f,.47f}};
    const int steps=Fast?32:64;
    for(int ring=0;ring<4;++ring)for(int j=0;j<=steps;++j){
        const FVector axis=radial(2*PI*j/steps);
        const bool halo=ring==3;
        const FVector out=halo?FVector(axis.X*.95,axis.Y,axis.X*.31):axis;
        const float height=halo?2.18f+ChantHeight()*ChantMix:.058f+ring*.026f;
        const FVector center=ground+up*height;
        stroke(center+out*(halo?.42:.9+.18*ring),out*.034+up*.014,tones[ring],1,j);
    }
    // A translucent twisting curtain fades toward the top. The wider,
    // brighter helical strands cross behind and in front of the caster.
    const int strands=Fast?12:21,segments=Fast?8:16;
    for(int strand=0;strand<strands+4;++strand){
        const bool arc=strand>=strands;
        const float phase=arc?(strand-strands)*.25f:float(strand)/strands;
        for(int j=0;j<=segments;++j){
            const float v=float(j)/segments;
            const float angle=2*PI*phase+t*(arc?.96f:-.72f)+v*(arc?-4.6f:1.65f);
            const FVector outward=radial(angle);
            const FVector tangent(-outward.Y,outward.X,0);
            const FVector point=ground+outward*(.86+.64*v)+up*(.067+4.2*v);
            const FVector width=arc?(tangent+up)*.064:tangent*(.106+.061*v);
            stroke(point,width,Spectrum(phase+.14f*v),FMath::Square(1-v)*(arc?.85f:.36f),j);
        }
    }
    for(int i=0;i<(Fast?36:84);++i){
        const float v=FMath::Frac(t*(.26f+(i%4)*.035f)+i*.618f);
        const float angle=1.5f*t+i*2.21f+3*v;
        const FVector out=radial(angle);
        const FVector point=ground+out*(.89+.46*FMath::Sin(i+3*v))+up*(3.9*v);
        const float glow=FMath::Sin(v*PI);
        const FVector width=FVector(-out.Y,out.X,0)*(.028f*glow);
        for(int j=0;j<3;++j)stroke(point+up*((j-1)*.079f*glow),width,tones[3],j==1?glow:0.f,j);
    }
    if(Preview==TEXT("vaultvoice")&&ChantMix==1.f){
        static bool checked=false;
        if(!checked&&Eyes<0&&Plasma.Points.Num()-start>800&&ChantHeight()>.47f){
            checked=true;
            UE_LOG(LogTemp,Display,TEXT("ASTRA VOICE full-body pose and aurora passed"));
        }
    }
}
