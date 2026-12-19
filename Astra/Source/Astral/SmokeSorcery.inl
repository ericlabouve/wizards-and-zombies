// Smoke duel vocabulary. Aster wears a star, the sun and moon echoes
// inherit one golden and one violet orbital arc when the atom splits.
static FLinearColor ShadeInk(int echo){
    return echo==0?FLinearColor(1,.16f,.113f):echo==1?FLinearColor(1,.64f,.19f):FLinearColor(.61f,.34f,1);
}
void VaporStroke(FVector p,FVector normal,FLinearColor ink,float intensity,bool connect){
    auto clear=ink;
    clear.A=0;
    ink.A=FMath::Clamp(intensity,0.f,1.f);
    Plasma.Vertex(p-normal,clear);
    Plasma.Vertex(p,ink);
    Plasma.Vertex(p+normal,clear);
    if(connect)Plasma.Row(3);
}
void ShadeSigil(V p,int echo,float gain,bool cinema){
    if(gain<.02f)return;
    const auto centre=Pos(p,cinema?1.63f:1.84f)+FVector(cinema?.34:.15,0,0);
    const FVector up=cinema?FVector::UpVector:FVector(.846,0,.534);
    const int count=Fast?40:64;
    const float spin=ReduceMotion?0.f:Time*.48f;
    const auto hue=ShadeInk(echo);
    for(int j=0;j<=count;j++){
        const float u=float(j)/count;
        const float a=echo==2?PI*(.19f+1.62f*u):u*2*PI+spin;
        const float r=(echo==0?1+.21f*FMath::Cos(5*a-spin*4):echo==1?1+.125f*FMath::Cos(12*a-spin*8):1)
                       *gain*(cinema?.81f:.64f);
        const auto normal=up*FMath::Sin(a)+FVector::RightVector*FMath::Cos(a);
        const float width=echo==2?.013f+.18f*FMath::Sin(u*PI):.089f;
        VaporStroke(centre+normal*r,normal*width,hue,.72f*gain,j>0);
    }
}
void SoulDivision(float t,float spread){
    const auto source=Pos({0,-2.82f},1.33f);
    const auto open=FMath::SmoothStep(.0f,.55f,t);
    const auto collapse=FMath::SmoothStep(1.29f,1.68f,t);
    const auto mist=1-FMath::SmoothStep(2.31f,2.96f,t);
    const auto ball=open*(1-.79f*collapse);
    const float impulse=FMath::SmoothStep(1.63f,1.78f,t)*(1-FMath::SmoothStep(1.8f,2.31f,t));
    static constexpr const char* sparks[]={"RScarlet","RHoney","RAmethyst"};
    if(t<1.83f){
        const float gain=open*(1-FMath::SmoothStep(1.65f,1.83f,t));
        Emit("RJade",source,Rotary(41,Time*282),(.19f+.15f*collapse)*gain);
        for(int k=0;k<3;k++){
            const float phase=k*PI/3+t*.71f;
            const FVector longAxis(0,FMath::Cos(phase),FMath::Sin(phase));
            const FVector shortAxis(.61,-.44*FMath::Sin(phase),.44*FMath::Cos(phase));
            for(int j=0;j<=44;j++){
                const float u=j/44.f;
                const float a=2*PI*u+t*(4+t*2.5f)+k*2.08f;
                const auto dir=longAxis*FMath::Cos(a)*1.25+shortAxis*FMath::Sin(a);
                const auto at=source+dir*ball;
                VaporStroke(at,dir*(.043+.115*u*u),ShadeInk(k),gain*(.29f+.62f*u*u),j>0);
                if(j==44)Emit(sparks[k],at,Rotary(0,t*167),.14f*gain);
            }
        }
    }
    if(impulse>0){
        DrawWispRing(source,Rotary(90),.15f+3.3f*(t-1.63f),t*6,impulse);
        if(!ReduceFlashes)Emit("RHoney",source,Rotary(72,Time*84),.36f*impulse);
        for(int k=0;k<(Fast?18:39);k++){
            const float a=k*2.4f;
            const auto dir=FVector(.4*FMath::Cos(7*a),FMath::Cos(a),FMath::Sin(a));
            const auto at=source+dir*((.2+spread*3.81)*(.72+.39*FMath::Sin(a*6)));
            Emit(sparks[k%3],at,dir.Rotation().Quaternion()*Rotary(90),.081f*impulse);
        }
    }
    if(spread>.01f&&mist>.01f)for(int sign:{-1,1})for(int side:{-1,1}){
        const auto hue=ShadeInk(sign<0?1:2);
        for(int j=0;j<=30;j++){
            const float u=j/30.f,a=t*9-u*18;
            const FVector normal=FVector(FMath::Sin(a),0,FMath::Cos(a))*side;
            const auto at=source+FVector(.46*u,4*sign*spread*u,.18*FMath::Sin(PI*u))+normal*(.26*u);
            VaporStroke(at,normal*(.085+.16*u),hue,mist*(.33f+.44f*u),j>0);
        }
    }
}
void DuelImpact(V p,float progress,FLinearColor hue){
    if(progress<0||progress>=1)return;
    const float size=.25f+progress*.82f;
    const float alpha=1-progress;
    const auto at=Pos(p,1.28f);
    for(int j=0;j<=24;j++){
        const float a=2*PI*j/24;
        const auto normal=FVector(FMath::Cos(a),FMath::Sin(a),.14f*FMath::Cos(3*a));
        VaporStroke(at+normal*size,normal*.17,hue,.77f*alpha,j>0);
    }
    DrawCloud(at,.35f+size*1.22f,Time*4,.58f*alpha);
}
void GreyComet(const FLastDraw::Bolt& f,FVector origin,float radius){
    const auto forward=Rotary(0,Yaw(f.velocity));
    const float age=FMath::Max(0.f,2.3f-f.life);
    const float length=FMath::Min(age*f.velocity.length(),.86f+1.58f*f.charge);
    if(length<.015f)return;
    const FLinearColor hue=f.hostile?FLinearColor(1,.23f,.11f):FLinearColor(.36f,.95f,.86f);
    const int steps=Fast?8:14;
    for(int k:{0,1,2}){
        for(int j=0;j<=steps;j++){
            const float u=float(j)/steps;
            const float a=u*8+Time*6+k*2.0944f;
            const auto radial=forward.RotateVector(FVector(0,FMath::Cos(a),FMath::Sin(a)));
            const auto pos=origin-forward.GetForwardVector()*(u*length)+radial*(radius*(.52+.25*u))+FVector(0,0,.21*u*u);
            VaporStroke(pos,radial*(radius*(.69+.54*u)),j<2?hue:FLinearColor(.37f,.41f,.46f),.54f*(1-u),j>0);
        }
    }
    for(int i=0;i<5;i++){
        const float u=i*.19f;
        const auto centre=origin-forward.GetForwardVector()*(length*u)+FVector(0,0,.19*u*u);
        DrawCloud(centre,radius*(1.25f+.56f*u),Time*4+i,.85f*(1-u));
    }
}
