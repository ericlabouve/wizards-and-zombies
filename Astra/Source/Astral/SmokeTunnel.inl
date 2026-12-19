// Cross-sections use the same lateral prediction as the challenge. Spiral
// eddies advect towards the player, leaving a thin roof to see turns through.
// Emit connected strips, not stacks of displaced rings or particle sprites.
void DrawTube(int seat){
    const auto& d=Bout;
    const int around=Fast?16:24;
    const int along=Fast?32:52;
    const float t=d.stage==FLastDraw::Tunnel?float(d.age):0;
    const float u=ReduceMotion?.46f*t:t;
    const float scale=d.scale();
    const auto lip=Pos({0,-3.18f},1.69f);
    for(int j=0;j<=along;j++){
        const float offset=6.78f*j/along;
        const auto part=FSmokeMotion::tube(d,seat,offset);
        const FVector centre=FMath::Lerp(Pos(part.centre,part.height),lip,double(FMath::SmoothStep(6.34f,6.78f,offset)));
        const float phase=offset+u*FSmokeMotion::Flow;
        const float roll=.61f*offset-.86f*u;
        for(int i=0;i<=around;i++){
            const float a=2.f*PI*i/around+roll;
            const float x=FMath::Cos(a),z=FMath::Sin(a);
            const float wisp=.47f*FMath::Sin(3*a+phase*3.2f)+.32f*FMath::Cos(4*a+phase*2.15f)+.21f*FMath::Cos(7*a-phase*5.11f);
            const float tone=.32f+.23f*wisp;
            const float fade=part.opacity*(.16f+.49f*x*x)*(1-.86f*FMath::Max(0.f,z));
            Plasma.Vertex(centre+FVector(0,x,z)*(part.radius*(1+.074*wisp)),
                FLinearColor(tone,tone+.042f,tone+.075f,fade*(.39f+.33f*wisp)));
        }
        if(j)Plasma.Row(around+1);
    }
    // Leave a bright pair of trails on the inside wall, and a looser,
    // feathered band of silver smoke that breaks over the top.
    for(int j=0;j<(Fast?4:7);j++){
        for(int k=0;k<=along;k++){
            const float offset=6.78f*k/along;
            const auto part=FSmokeMotion::tube(d,seat,offset);
            const float phase=offset+u*FSmokeMotion::Flow;
            const float a=j<2?j*PI+.092f*FMath::Sin(phase*3):
                j*1.2566f+offset*.95f+.71f*u+.13f*FMath::Sin(phase*2+j);
            const float x=FMath::Cos(a),z=FMath::Sin(a);
            const auto centre=FMath::Lerp(Pos(part.centre,part.height),lip,double(FMath::SmoothStep(6.34f,6.78f,offset)));
            const FVector outward(0,x,z);
            const float crest=FMath::Sin(phase*4.11f+j*3.7f);
            const auto point=centre+outward*(part.radius*(j<2?1.:1.+.067*crest));
            const FVector side=FVector(0,-z,x)*(part.radius*(j<2?.07:.3+.136*crest));
            const float alpha=part.opacity*(j<2?.63f:.22f+.13f*crest)*(1-.76f*FMath::Max(0.f,z));
            const auto clear=FLinearColor(.34f,.37f,.43f,0);
            Plasma.Vertex(point-side,clear);
            Plasma.Vertex(point,j<2?FLinearColor(.52f,.72f,.75f,alpha):FLinearColor(.43f,.46f,.48f,alpha));
            Plasma.Vertex(point+side,clear);
            if(k)Plasma.Row(3);
        }
    }
    for(int j=0;j<(Fast?42:88);j++){
        const float offset=FMath::Fmod(7.62f+j*.619f-FMath::Fmod(t*FSmokeMotion::Flow,6.78f),6.78f);
        const auto part=FSmokeMotion::tube(d,seat,offset);
        const float a=j*2.4f+u*.84f,x=FMath::Cos(a),z=FMath::Sin(a);
        const float fade=part.opacity*FMath::SmoothStep(0.f,.53f,offset)*(1-FMath::SmoothStep(5.38f,6.74f,offset));
        const auto at=Pos(part.centre,part.height)+FVector(0,x,z)*part.radius;
        DrawCloud(at,(.32f+.15f*FMath::Sin(4*u+j))*scale,u*2+j,.47f*fade*(1-.85f*FMath::Max(0.f,z)));
    }
    const auto gate=FSmokeMotion::tube(d,seat,0);
    const bool safe=d.aligned(seat);
    Emit(safe?"RJadeRing":"RScarletRing",Pos(gate.centre,gate.height),Rotary(90),gate.radius);
    for(int side:{-1,1}){
        const auto mark=Pos(gate.centre,.091f)+FVector(0,side*gate.radius,0);
        Emit(safe?"RJade":"RScarlet",mark,FQuat::Identity,.16f);
    }
    const auto& self=d.wizardAt(seat);
    Emit(seat==Seat?"RHoney":"RJade",Pos(self.player,1.28f)-FVector(.39,0,0),FQuat::Identity,.094f);
    if(!safe){
        // In a crowded local view the screen edge can hide a heading change.
        // A trail of red chevrons points from the lost runner to the safe span.
        const float dir=self.player.x<gate.centre.x?1.f:-1.f;
        const float distance=FMath::Abs(self.player.x-gate.centre.x)-gate.radius;
        const int count=FMath::Clamp(int(distance/.39f),1,10);
        for(int j=0;j<count;j++)for(int wing:{-1,1}){
            const float fraction=(j+.64f)/count;
            auto mark=Pos(self.player,1.03f)+FVector(-.51,dir*(.32f+.81f*distance*fraction),0);
            const float pulse=.63f+.37f*FMath::Cos(5*Time-j*.83f);
            for(int k=-1;k<=1;k++){
                const FVector centre=mark+FVector(0,dir*.073*k,wing*.073*(1-k));
                VaporStroke(centre,FVector(0,0,.066),FLinearColor(1,.22f,.047f),pulse,k>-1);
            }
        }
    }
    if(self.flash>.01f){
        const float q=1-self.flash;
        for(int ray=0;ray<11;ray++){
            const float a=ray*(2*PI/11)+q*.71f;
            const FVector dir(0,FMath::Cos(a),FMath::Sin(a));
            const auto loc=Pos(gate.centre,gate.height)+dir*(gate.radius+q*.26f*scale);
            Emit("RJade",loc,Rotary(0,0,90-360*ray/11.f),.091f*self.flash);
        }
    }
}
