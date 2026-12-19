// Metre-space, vertex-tinted geometry. Reuse the render proxy as long as
// topology is stable. Nothing here participates in collisions or lockstep.
struct Surface {
    UProceduralMeshComponent* Mesh=nullptr;
    TArray<FVector> Points,Normals;
    TArray<FColor> Tints;
    TArray<int32> Indices;
    int LastN=0,LastI=0;
    uint32 Shape=0,LastShape=0;
    void Init(AActor* Owner,UMaterialInterface* Finish){
        Mesh=NewObject<UProceduralMeshComponent>(Owner);
        Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Mesh->SetCanEverAffectNavigation(false);
        Mesh->SetCastShadow(false);
        Mesh->SetMaterial(0,Finish);
        Owner->AddInstanceComponent(Mesh);
        Mesh->RegisterComponent();
    }
    void Vertex(FVector point,FLinearColor tint,FVector normal=FVector::UpVector){
        Points.Add(point*100);Normals.Add(normal);Tints.Add(tint.ToFColor(false));
    }
    // Connect the last two rows of a regular strip.
    void Row(int count){
        Shape=Shape*16777619u+uint32(count);
        int base=Points.Num()-2*count;
        for(int i=base;i<base+count-1;i++){
            Indices.Add(i);Indices.Add(i+count);Indices.Add(i+1);
            Indices.Add(i+1);Indices.Add(i+count);Indices.Add(i+count+1);
        }
    }
    void Commit(){
        if(!Mesh)return;
        if(Points.IsEmpty()){
            if(LastN)Mesh->SetVisibility(false);
            LastN=0;return;
        }
        if(LastN!=Points.Num()||LastI!=Indices.Num()||Shape!=LastShape){
            Mesh->CreateMeshSection(0,Points,Indices,Normals,{},Tints,{},false);
            Mesh->SetVisibility(true);
        }else Mesh->UpdateMeshSection(0,Points,Normals,{},Tints,{});
        LastN=Points.Num();LastI=Indices.Num();LastShape=Shape;Shape=0;
        Points.Reset();Normals.Reset();Indices.Reset();Tints.Reset();
    }
} SeaSurface,Plasma,Irises;
void LoadSurfaces(){
    auto* material=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_Spray.M_Spray"));
    if(!material)UE_LOG(LogTemp,Error,TEXT("Missing water material"));
    SeaSurface.Init(Root,material);Plasma.Init(Root,material);
    Plasma.Mesh->SetTranslucentSortPriority(1);
    Irises.Init(Root,Fin[0]);DivineArt.Init(Root,Fin[0]);
}
void NacreEyes(FVector origin,FQuat turn,FVector size){
    // Attach to the actual head joint. Web/whale.js's pupil and iris were
    // shader-only details, missing from the mesh exported to Unreal.
    using C=FLinearColor;
    for(float sign:{-1.f,1.f}){
        const FVector axis=FVector(.045,sign,0).GetSafeNormal();
        const FVector right=FVector(1,-sign*.045,-.077).GetSafeNormal();
        const FVector up=FVector(.077,0,1).GetSafeNormal();
        const FVector centre=FVector(5.04,sign*2.521,-.216);
        for(int ring=0;ring<=13;ring++){
            float r=ring/13.f;
            for(int j=0;j<=72;j++){
                const float theta=j*2*PI/72, x=r*FMath::Cos(theta),z=r*FMath::Sin(theta);
                const float fibre=.72f+.20f*FMath::Sin(theta*27)+.08f*FMath::Cos(theta*13);
                C ink=ring<=6?C(.001,.003,.008):ring==7?C(.95,.49,.08):
                    ring<11?C(.92,.30,.042)*fibre:ring==11?C(.065,.31,.25):C(.012,.026,.047);
                ink.A=1;
                FVector p=centre+right*(x*.332)+up*(z*.159)+axis*(.213-.060*r*r);
                Irises.Vertex(origin+turn.RotateVector(p*size),ink,turn.RotateVector((axis+right*.43*x+up*.75*z).GetSafeNormal()));
            }
            if(ring)Irises.Row(73);
        }
        for(int j=0;j<2;j++){
            FVector p=centre+right*(j?.051:.084)+up*(j?.078:.060)+axis*.211;
            Put("LD6",origin+turn.RotateVector(p*size),turn.Rotator(),FVector(j?.008:.017));
        }
    }
}
// A shallow shore wash at the southern lip. The advancing breaker has a
// plunging lip, aerated face, spreading foam and independently lofted spray.
void Breaker(V dir,float front,bool wash){
    using C=FLinearColor;
    const V side={dir.z,-dir.x};
    const float t=Time;
    const int count=Fast?112:204;
    const float half=wash?23.5f:33.f;
    const float strength=wash?.26f:G.crossing.depth==0?.82f:1.f;
    const float span=wash?1.5f:1.f;
    const auto noise=[&](float u){return FMath::Sin(u*1.35f+t*2.7f)*.12f+FMath::Sin(u*3.4f-t*3.f)*.057f+FMath::Cos(u*.47f+t)*.16f;};
    // Distances relative to the gameplay crossing. The foam runs out
    // in front and the crest rolls back over its own translucent belly.
    struct Rim {float d,h;C dye;};
    const Rim rim[]={
        {-4.25f,.027f,{.01,.12,.19,0}}, {-2.80f,.042f,{.02,.20,.32,.17}},
        {-1.79f,.12f,{.017,.13,.22,.41}}, {-1.03f,.31f,{.014,.18,.26,.58}},
        {-.49f,.62f,{.026,.36,.43,.63}}, {-.22f,.79f,{.11,.56,.60,.62}},
        {-.06f,.87f,{.50,.86,.91,.82}}, {.11f,.86f,{.84,.97,1,.91}},
        {.21f,.76f,{.66,.94,.97,.78}}, {.18f,.65f,{.16,.63,.69,.52}},
        {.03f,.53f,{.05,.37,.45,.34}}, {-.06f,.28f,{.016,.24,.30,.47}},
        {.11f,.12f,{.12,.56,.62,.55}}, {.37f,.07f,{.61,.9,.96,.64}},
        {.93f,.039f,{.12,.52,.56,.21}}, {1.67f,.023f,{.08,.42,.5,0}}
    };
    for(int k=0;k<int(UE_ARRAY_COUNT(rim));k++){
        const auto& r=rim[k];
        for(int i=0;i<=count;i++){
            float u=half*(2.f*i/count-1);
            float n=noise(u);
            float froth=.5f+.27f*FMath::Sin(u*15+5*t+k*2)+.23f*FMath::Cos(u*7-t*4+k);
            const float offset=n*(wash?2.6f:.47f)+(k>=12||k<3?n+froth*.34f:0);
            V p=dir*(front+span*r.d+offset)+side*u;
            float fade=1-FMath::SmoothStep(22.85f,24.4f,FMath::Max(FMath::Abs(p.x),FMath::Abs(p.z)));
            C tint=r.dye;
            tint.A*=fade*(.68f+.32f*froth)*(ReduceFlashes?.68f:1.f);
            const float h=r.h*strength*(1+n+.14f*froth);
            SeaSurface.Vertex(Pos(p,.027f+h),tint);
        }
        if(k)SeaSurface.Row(count+1);
    }
    for(int i=0;i<(Fast?85:184);i++){
        float u=half*(2.f*FMath::Frac((i+1)*.618034f)-1);
        const float life=FMath::Frac(t*(1.27f+.26f*FMath::Cos(4.f*i))+i*.719f);
        const float n=noise(u);
        const float h=(1-life)*(.86f+n)+life*.06f+life*(1-life)*(1.6f+.88f*FMath::Sin(i*2.f));
        V p=dir*(front+n*.51f+.08f+life*(.54f+.37f*FMath::Cos(float(i))))+side*u;
        const float opacity=FMath::Sin(PI*life)*(ReduceFlashes?.36f:.76f);
        FVector c=Pos(p,.04f+strength*h);
        const FVector cross(-side.z,side.x,0);
        const FVector tilt=FVector(-dir.z,dir.x,1.1f-2.4f*life).GetSafeNormal();
        float r=.024f+.047f*FMath::Frac(.119f*i);
        for(int row=0;row<3;row++){
            for(int j=0;j<3;j++)SeaSurface.Vertex(c+(cross*(j-1)+tilt*((row-1)*1.8))*r,
                C(.63,.89,1,j==1&&row==1?opacity:0));
            if(row)SeaSurface.Row(3);
        }
    }
}
void Ocean(){
    if(Cinema()||Reading())return;
    if(G.crossing.depth==0){
        // Continuous shallows blend into the ocean beyond the low wall.
        const int cuts=Fast?58:100;
        for(int k=0;k<=34;k++){
            for(int j=0;j<=cuts;j++){
                float x=50.f*j/cuts-25.f;
                const float z=10.9f+k*.48f+.43f*FMath::Sin(x*.86f+Time*.86f);
                float depth=FMath::SmoothStep(10.9f,14.f,z);
                float ripple=.50f+.28f*FMath::Sin(3.5f*z+Time*3.1f+x*.67f)+.22f*FMath::Cos(6.72f*z-Time*2.6f-1.3f*x);
                float reflection=ripple*ripple*ripple;
                SeaSurface.Vertex(Pos({x,z},.013f+depth*(.058f+.11f*ripple)),FLinearColor(.009f+.13f*reflection,.088f+.3f*reflection,.14f+.3f*reflection,depth*.76f));
            }
            if(k)SeaSurface.Row(cuts+1);
        }
        Breaker({0,-1},-13.27f+.56f*FMath::Sin(Time*1.63f),true);
        Breaker({0,-1},-18.6f+1.44f*FMath::Sin(Time*1.23f),true);
    }
    if(G.orrery.serial&&G.orrery.time>0)Breaker(G.tideHeading(),G.tideFront(),false);
}
