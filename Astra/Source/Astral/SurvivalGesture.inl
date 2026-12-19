// Facial acting for the moving skull. Near the lens the lower-cost baked
// limbus is covered with a shaped cornea and two moving lids. The pupil
// leads the neck on a turn. The jaw independently controls the cheek
// membranes and the two strips of tongue that split near the tip.
bool SBFaceNear(FVector point,float size)const{
    return Lens&&(point-Lens->GetActorLocation()*.01).SizeSquared()<=size*size*(Fast?98.f:324.f);
}
void SBEyesAndJaw(const FSBFrame* bones,float size,int family,float closed,float focus,float heat){
    const auto& skull=bones[3];
    const auto& jaw=bones[4];
    if(!SBFaceNear(skull.P,size))return;
    static const FLinearColor lit[]={{1,.59f,.086f,1},{1,.275f,.023f,1},{.36f,1,.31f,1},{.19f,.71f,1,1}};
    static const FLinearColor skin[]={{.152f,.161f,.19f,1},{.197f,.065f,.047f,1},
        {.053f,.149f,.071f,1},{.05f,.142f,.269f,1}};
    const auto flame=lit[family];
    const auto cheek=skin[family];
    const float shut=FMath::Clamp(closed,0.f,1.f);
    const float gape=SBEase(.06f,.46f,float(jaw.R.X));
    const float glow=heat*(ReduceFlashes?.38f:1.f);
    const int steps=Fast?9:16;
    for(float s:{-1.f,1.f}){
        const FVector center(.423,s*.343,.172),axis(.52,s*.854,0),across(.854,-s*.52,0);
        const auto normal=skull.Q.RotateVector(axis);
        const float gaze=FMath::Clamp(-focus*s,-.23f,.23f);
        const auto slit=.144f-.051f*glow;
        for(int i=0;i<=steps;i++){
            const float t=2.f*i/steps-1.f;
            const float w=FMath::Sqrt(FMath::Max(0.f,1.f-t*t));
            const float rise=-.017f*t;
            const float bottom=rise-.044f*w*(1-shut);
            const float top=rise+.055f*w*(1-shut);
            const auto surface=[&](float z,float layer){
                const float shape=FMath::Max(0.f,1.f-FMath::Square((z-rise)/.093f));
                const float r=.006f+.074f*w*shape+layer;
                return skull.Point(center+axis*r+across*(t*.101)+FVector::UpVector*z,size);
            };
            const float core=FMath::Abs(t-gaze);
            const float ink=SBEase(slit*.39f,slit*1.29f,core);
            const auto litEye=FMath::Lerp(FLinearColor(.003f,.003f,.008f,1),flame,ink);
            const auto edge=FMath::Lerp(cheek,FLinearColor(.012f,.007f,.009f,1),.72f);
            auto lid=FMath::Lerp(cheek,FLinearColor(.68f,.48f,.186f,1),.31f);
            Irises.Vertex(surface(rise-.074f*w,-.014f),cheek,normal);
            Irises.Vertex(surface(bottom-.009f*w,.006f),lid,normal);
            Irises.Vertex(surface(bottom,.008f),edge,normal);
            Irises.Vertex(surface(FMath::Lerp(bottom,top,.17f),0),litEye,normal);
            Irises.Vertex(surface(FMath::Lerp(bottom,top,.66f),0),litEye,normal);
            Irises.Vertex(surface(top,.008f),edge,normal);
            Irises.Vertex(surface(top+.019f*w,.011f),lid,normal);
            Irises.Vertex(surface(rise+.088f*w,-.018f),cheek,normal);
            if(i)Irises.Row(8);
            auto halo=litEye;
            halo.A=.04f;Plasma.Vertex(surface(bottom,.002f),halo);
            halo.A=(.41f+.32f*glow)*ink;Plasma.Vertex(surface(FMath::Lerp(bottom,top,.54f),.002f),halo);
            halo.A=.02f;Plasma.Vertex(surface(top,.002f),halo);
            if(i)Plasma.Row(3);
        }
        // Connect the flanks of the mouth across the hinge. The second
        // ridge stretches taut just before a snap.
        for(int j=0;j<6;j++){
            const float u=.2f*j;
            const auto a=skull.Point(FVector(.18+.27*u,s*(.235+.053*u),-.026),size);
            const auto b=jaw.Point(FVector(.024+.168*u,s*(.222+.052*u),-.024),size);
            const auto p=FMath::Lerp(a,b,.49f)+normal*(.014f*size*gape);
            Irises.Vertex(a,cheek,normal);
            Irises.Vertex(p,FLinearColor(.27f,.046f,.028f,1),normal);
            Irises.Vertex(b,FLinearColor(.087f,.009f,.023f,1),normal);
            if(j)Irises.Row(3);
        }
        for(int j=0;j<13;j++){
            const float u=j/12.f;
            const float fork=SBEase(.63f,1.f,u);
            const float side=.067f*fork*s;
            const float width=(.123f+.029f*FMath::Sin(PI*u))*(1-.96f*fork);
            const float roof=-.021f+.016f*FMath::Sin(PI*u)+gape*
                (.028f+.035f*fork*FMath::Cos(9.f*Time-5*u+s));
            const float x=.073f+.494f*u+.116f*gape*u;
            const auto line=FMath::Lerp(FLinearColor(.239f,.027f,.052f,1),flame,.52f*glow*(1-u));
            const auto ridge=FMath::Lerp(line,FLinearColor(.819f,.088f,.091f,1),.24f);
            const auto up=jaw.Q.RotateVector(FVector::UpVector);
            Irises.Vertex(jaw.Point(FVector(x,side,roof),size),line,up);
            Irises.Vertex(jaw.Point(FVector(x,side+s*width*.49,roof+.024*(1-fork)),size),ridge,up);
            Irises.Vertex(jaw.Point(FVector(x,side+s*width,roof-.015),size),line,up);
            if(j)Irises.Row(3);
        }
    }
}

// Angular lag across three caudal joints. A low sweep needs the tail
// trailing the hips at release, then overtaking the planted forepaws.
void SBFollowThrough(FSBFrame* bones,float phase,float coil,float flight,float wake,float death,float react){
    const auto& d=G.dragon;
    const bool whipping=d.state==14;
    const float active=(1-wake)*(1-death);
    const float power=ReduceMotion?.67f:1.f;
    for(int j=0;j<3;j++){
        const float lag=.045f*j;
        const float pull=whipping?SBEase(.07f+lag,.34f+lag,phase)*(1-SBEase(.46f+lag,.64f+lag,phase)):0;
        const float lash=whipping?SBEase(.49f+lag,.67f+lag,phase)*(1-SBEase(.71f+lag,1.f,phase)):0;
        const float swing=FMath::Sin(2*PI*phase-.83f*j);
        auto& t=bones[5+j].R;
        t.Y+=(.32*pull-.24*lash+.085*react*FMath::Cos(1.4*j)+.105*flight*swing)*active;
        t.X+=(-.074*pull+.087*lash-.046*coil+.091*flight*FMath::Cos(1.73*swing+j))*active;
        t.Z+=(.17*pull-.15*lash+.045*flight*swing)*active;
    }
    for(int j=0;j<2;j++){
        const float s=j?1.f:-1.f;
        const float weight=active*(1-flight)*power;
        const float twitch=FMath::Cos(Time*2.91f+j*1.94f);
        const float tension=FMath::Sin(Time*1.09f+G.map+.71f*s);
        auto& wing=bones[8+j*6].R;
        auto& sail=bones[9+j*6].R;
        wing.X+=.034*twitch*weight+.19*coil*s;
        wing.Y+=s*(.071*tension*weight+.56*coil);
        wing.Z+=s*(.061*tension*weight+.33*coil);
        sail.Y+=s*(.043*twitch*weight+.29*coil);
        sail.Z+=s*(.069*FMath::Sin(Time*2.91f+j*1.94f-.72f)*weight-.41*coil);
    }
}
