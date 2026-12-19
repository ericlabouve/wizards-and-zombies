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

// A warning, not a combat swing. The three elders use a paired blessing,
// a left-hand salute or a right-hand invitation. All finish by slowly
// lowering the palms, then the words crumble along with the wall.
void SBParley(int index,const FSBFrame* bones,float size){
    const auto& keeper=G.trees[index];
    if(keeper.shield<=0||!Lens)return;
    const float age=4.4f-keeper.shield;
    const auto foot=Pos(keeper.p+keeper.aim*1.35f);
    if((foot-Lens->GetActorLocation()*.01).SizeSquared()>(Fast?144.f:484.f))return;
    const auto forward=FVector(-keeper.aim.z,keeper.aim.x,0);
    const auto lateral=FVector::UpVector^forward;
    const auto up=FVector::UpVector;
    const float rise=SBEase(0.f,.4f,age)*SBEase(0.f,.29f,keeper.shield);
    const float cast=SBEase(0.f,.18f,age)*(1-SBEase(.57f,1.17f,age));
    const int hue=index==0?5:index==1?2:3;
    for(float side:{1.f,-1.f}){
        const auto palm=bones[side>0?6:10].Point(FVector(.405,side*.24,-.98),size);
        const auto post=foot+lateral*(2.28f*side)+forward*.319f;
        const auto end=post+up*(rise*2.14f);
        if(cast>.007f){
            const auto normal=((end-palm)^up).GetSafeNormal();
            for(int j=0;j<=18;j++){
                const float t=j/18.f;
                const float phase=t*6.f-7.26f*age;
                const float swing=FMath::Sin(t*PI);
                const auto knot=FMath::Lerp(palm,end,t)+up*(swing*(.47+.16*FMath::Cos(phase)))+
                    normal*(swing*.219f*FMath::Sin(phase));
                const auto width=normal*(.033+.069*swing);
                FLinearColor sap(.391f,.924f,.34f,0);
                Plasma.Vertex(knot-width,sap);
                sap.A=cast*(.57f+.39f*FMath::Cos(phase));Plasma.Vertex(knot,sap);
                sap.A=0;Plasma.Vertex(knot+width,sap);
                if(j)Plasma.Row(3);
            }
        }
        for(int j=0;j<(Fast?4:8);j++){
            const float u=j/8.f;
            const float leaf=SBEase(.14f+.31f*u,.5f+.33f*u,age)*
                SBEase(.03f+.25f*u,.42f+.22f*u,keeper.shield);
            if(leaf<.01f)continue;
            const float twist=6.4f*u+side*.1f*FMath::Cos(2.1f*Time);
            const auto bud=post+up*(.27+u*1.97)*rise+lateral*(.097*FMath::Cos(twist));
            Put("FXFrond",bud,FRotator(34*side,Yaw(keeper.aim)+j*67,47*side),FVector(.148*leaf));
            Put(Gems(hue),bud+forward*.066,FRotator(0,50*j,84),FVector(.063f*leaf));
        }
    }
}

// The three wards appear once more as light rising from the grove.
// They wind into Briar Hollow's heart as the final roots tear free.
void SBRemembrance(FVector root,FVector heart,float age){
    if(age<.46f||age>3.71f)return;
    const int segments=Fast?12:28;
    const float gain=ReduceFlashes?.46f:1.f;
    const float count=ReduceMotion?.47f:1.08f;
    for(int j=0;j<3;++j){
        const float clock=(age-.46f-.19f*j)/2.15f;
        const int hue=j==0?5:j==1?2:3;
        const float strength=SBEase(0.f,.175f,clock)*(1-SBEase(1.f,1.25f,clock));
        if(strength<=.003f)continue;
        for(int k=0;k<=segments;k++){
            const float f=float(k)/segments;
            const float u=FMath::Clamp(clock-.34f*(1.f-f),0.f,1.f);
            const float angle=PI*(j*.6667f+.51f+u*count);
            const auto normal=FVector(FMath::Cos(angle),FMath::Sin(angle),0);
            const float r=4.12f*(1-SBEase(.37f,1.f,u));
            const auto p=FMath::Lerp(root,heart,SBEase(.06f,.95f,u))+normal*r+
                FVector::UpVector*(.17+.74*FMath::Sin(PI*u));
            const auto width=normal*(.148*strength*f+.018);
            FLinearColor paint=j==0?FLinearColor(.98f,.486f,.036f):j==1?
                FLinearColor(.11f,.83f,.38f):FLinearColor(.015f,.568f,.898f);
            paint.A=0;Plasma.Vertex(p-width,paint);
            paint.A=f*strength*.88f*gain;Plasma.Vertex(p,paint);
            paint.A=0;Plasma.Vertex(p+width,paint);
            if(k)Plasma.Row(3);
            if(k==segments)Put(Gems(hue),p,FRotator(-17,angle*57,43),FVector(.164*strength));
            else if(k%5==0&&f>.12f&&!Fast)
                Put("FXFrond",p,FRotator(angle*72,k*36,39),FVector(.136*strength*f));
        }
    }
}

void SBKeeperAct(int index,FSBFrame* bones,float move,float warning,float lift,float slam,float howl){
    const auto& tree=G.trees[index];
    const float angle=Time*1.37f+index*2.1f;
    const float left=index==1?1.f:index==2?-1.f:0.f;
    const float listen=warning*(.4f+.6f*SBEase(0.f,.62f,4.4f-tree.shield));
    const float aside=.066f*FMath::Sin(angle)*move;
    const float cast=index==3&&tree.rake?lift:0.f;
    const float turn=index==3?0.f:left*.123f*(listen+.62f*lift);
    bones[2].R+=FVector(.047*listen-.031*move+.087*cast,-turn-.113*cast,.063*listen*left+aside);
    bones[3].R.X+=.081*listen*(1+.47*FMath::Cos(7*angle))+.14*slam;
    bones[4].R+=FVector(.061*FMath::Sin(angle*.74)*move+.14*slam,
        -.081*cast-.165*turn,.18*howl*FMath::Sin(angle)-.14*slam*left);
    for(int k=0;k<2;k++){
        const int joint=5+4*k;
        const float s=k==0?1.f:-1.f;
        const float active=1.f-FMath::Max(0.f,-s*left);
        const float address=active*listen;
        const float quiet=listen-address;
        const float weave=FMath::Sin(1.26f*angle+1.57f*k);
        // The long single branch comes up early. The other rises behind
        // it so that the pair appears to gather energy, then rakes down.
        bones[joint].R+=FVector(-.24*address+.72*quiet+.29*cast*s+.085*move*weave,
            s*(.22*address-.218*cast),s*(.31*address+.22*cast*s-.136*slam));
        bones[joint+1].R+=FVector(.36*quiet-.29*address-.31*cast*s+.09*move*weave,
            -.17*s*listen+.16*howl*s,s*(.24*move*weave+.23*address+.47*cast*s+.31*slam));
    }
}
