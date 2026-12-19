// Ambient animation. All centres are outside the playable boundary and
// come from the same clock as the vault. Never advance the encounter RNG.
void EWSoftLight(FVector center,FVector right,FVector up,FLinearColor color,float phase){
    constexpr int sectors=14;
    const float strength=color.A;
    for(int i=0;i<=sectors;i++){
        const float a=i*(2*PI/sectors);
        const float ripple=1.f+.079f*FMath::Cos(phase+3*a)+.055f*FMath::Sin(2*phase+5*a);
        const FVector radial=(right*FMath::Cos(a)+up*FMath::Sin(a))*ripple;
        color.A=strength;Plasma.Vertex(center,color);
        color.A=strength*.76f;Plasma.Vertex(center+radial*.43,color);
        color.A=strength*.23f;Plasma.Vertex(center+radial*.77,color);
        color.A=0.f;Plasma.Vertex(center+radial,color);
        if(i)Plasma.Row(4);
    }
}

void EWAbbeyFlight(FVector moon){
    const float t=Time*(ReduceMotion?.16f:1.f);
    const auto east=FVector::UpVector^moon.GetSafeNormal();
    EWSoftLight(moon*.985,east*34.,FVector::UpVector*32.,FLinearColor(.26f,.46f,.78f,.22f),0);
    // Two separate rising spirals. A deep downstroke beats against the
    // wind, with the hand wing following the elbow late into recovery.
    const int count=Fast?8:19;
    for(int i=0;i<count;i++){
        const bool near=i%3!=0;
        const float a=(near?.138f:-.092f)*t+FMath::Sin(t*.18f+i*.13f)*.18f+
             .43f*FMath::Cos(3.25f*i)+(near?-.39f:1.42f);
        const float h=(near?16.f:22.f)+1.27f*FMath::Sin(.55f*t+i)+2.48f*FMath::Cos(i*1.69f);
        const float radius=(near?38.f:56.f)+4*FMath::Sin(i*14.7f+.17f*t);
        const FVector lateral(FMath::Cos(a),FMath::Sin(a),0);
        const FVector along=(FVector::UpVector^lateral)*(near?1.:-1.);
        const auto axis=FVector::UpVector;
        const float phase=t*(13.9f+1.23f*FMath::Cos(float(i)))+i*13.4f;
        const float stroke=.5f+.5f*FMath::Cos(t*.84f+i*2.68f);
        const float flap=FMath::Cos(phase)*stroke;
        const auto center=lateral*radius+axis*(h-.076f*flap);
        const FLinearColor ink(.009f,.011f,.023f,1);
        for(float side:{1.f,-1.f}){
            const auto span=lateral*side;
            const auto bank=axis*(.12*side);
            const auto elbow=center+span*.28+bank*.4+axis*(.106+.184*flap);
            const auto tip=elbow+span*(.391-.078*flap)+bank-axis*.04+
                axis*(.299f*FMath::Cos(phase-.83f)*stroke)-along*.093;
            Irises.Vertex(center+along*.126,ink);
            Irises.Vertex(center-along*.28,ink);
            Irises.Vertex(elbow+along*.131,ink);
            Irises.Vertex(elbow-along*.122,ink);
            Irises.Row(2);
            Irises.Vertex(tip,ink);Irises.Vertex(tip-along*.016,ink);
            Irises.Row(2);
        }
    }
}

void EWVolcanicPlume(FVector base){
    const float t=Time*(ReduceMotion?.29f:1.f);
    const auto right=FVector(.326,.946,0);
    const auto up=FVector::UpVector;
    const int puffs=Fast?16:30;
    // Dark cooling tephra rides a cross-current. A layer of reflected
    // fire sits in front of it at the rim and gives the summit a hot core.
    for(int j=0;j<puffs;j++){
        const float u=FMath::Frac((j+.19f)/puffs+t*.044f);
        const float seed=j*27.91f;
        const float turn=seed+u*6.92f;
        const float r=4.74f+14.9f*u;
        auto p=base+right*(u*u*41.f+FMath::Cos(turn)*(.91f+3.86f*u))+
            up*(u*29.f+(3.21f*u+.88f)*FMath::Sin(turn));
        p.X+=FMath::Sin(seed)*r*.54f;
        FLinearColor ash=FMath::Lerp(FLinearColor(.221f,.028f,.006f),FLinearColor(.025f,.013f,.027f),
            FMath::SmoothStep(.026f,.33f,u));
        ash.A=.78f*(1.f-FMath::SmoothStep(.41f,1.f,u))*FMath::SmoothStep(0.f,.079f,u);
        EWSoftLight(p,right*r,up*(r*.78f),ash,turn);
    }
    const float pulse=ReduceFlashes?0.f:.043f*FMath::Cos(1.8f*t);
    EWSoftLight(base+up*1.14,right*11,up*8,FLinearColor(.93f,.112f,.012f,.46f+pulse),.71f*t);
    EWSoftLight(base+up*.25,right*5.85,up*3.6,FLinearColor(1,.31f,.013f,.54f+pulse),t);
    for(int j=0;j<(Fast?8:21);j++){
        const float u=FMath::Frac(t*(.24f+.083f*FMath::Cos(12.f*j))+j*.718f);
        const float r=13.f+FMath::Cos(j*8.87f)*4.f;
        const float height=11.f+FMath::Sin(j*2.1f)*4.4f;
        const float phase=j*2.47f;
        const FVector launch(FMath::Cos(phase),FMath::Sin(phase),0);
        const auto p=base+launch*(2.+u*r)+up*(u*(1-u)*4*height-3*u);
        const auto tangent=(launch*r+up*(4*(1-2*u)*height-3)).GetSafeNormal();
        const float size=.21f+.14f*FMath::Cos(3.f*j);
        const auto tail=tangent*(1.27f-u);
        FLinearColor ember(1,.19f,.018f,.97f);
        Plasma.Vertex(p-tail, FLinearColor(1,.076f,.008f,0));
        Plasma.Vertex(p-tail+right*.01,FLinearColor(1,.076f,.008f,0));
        Plasma.Vertex(p-right*size,ember);Plasma.Vertex(p+right*size,ember);Plasma.Row(2);
        Plasma.Vertex(p+tangent*size,ember);Plasma.Vertex(p+tangent*size+right*.01,ember);Plasma.Row(2);
    }
}
