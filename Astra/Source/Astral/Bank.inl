// Convert each authored mesh once. Animation and the crowd share instances.
struct FBatch {
    UInstancedStaticMeshComponent *Component=nullptr;
    UInstancedStaticMeshComponent *Distant=nullptr;
    TArray<FTransform> Next,FarTransforms;
    TArray<uint8> FarLast;
    static void Upload(UInstancedStaticMeshComponent* C,TArray<FTransform>& Next){
        int n=C->GetInstanceCount();
        if(!n && Next.IsEmpty())return;
        if(Next.Num()!=n){
            C->ClearInstances();
            if(Next.Num())C->AddInstances(Next,false,false,false);
        } else {
            bool changed=false;
            for(int i=0;i<n;i++){
                FTransform prev;
                C->GetInstanceTransform(i,prev);
                if(!prev.Equals(Next[i],.00001)){changed=true;break;}
            }
            if(changed)C->BatchUpdateInstancesTransforms(0,Next,false,true,true);
        }
        Next.Reset();
    }
    void Flush(const FVector& Eye=FVector::ZeroVector,double Limit=0){
        if(Distant){
            // Partition once, after the final camera pose (including cutscenes).
            // Keep instance order stable inside each batch. The overlap band
            // avoids repeated swaps when an idle actor breathes at the seam.
            if(FarLast.Num()!=Next.Num()) FarLast.Init(0,Next.Num());
            int NearCount=0;
            for(int i=0;i<Next.Num();++i){
                const auto& Pose=Next[i];
                const double Cut=Limit*(FarLast[i]?.925:1.075)*
                    FMath::Clamp(Pose.GetScale3D().GetAbsMax(),.9,1.6);
                FarLast[i]=FVector::DistSquared(Eye,Pose.GetLocation())>Cut*Cut;
                if(FarLast[i]) FarTransforms.Add(Pose);
                else {if(i!=NearCount)Next[NearCount]=Pose; ++NearCount;}
            }
            Next.SetNum(NearCount,EAllowShrinking::No);
            Upload(Distant,FarTransforms);
        }
        Upload(Component,Next);
    }
};
TMap<FName,FBatch> Batches;
TSet<FName> Absent;
UMaterialInterface* Fin[12]{};
UMaterialInterface* Squall=nullptr;
UMaterialInterface* Portraits[7]{};
void Bank(const FString& Label,bool Reduced=false) {
    TArray<uint8> bytes;
    if(!FFileHelper::LoadFileToArray(bytes,*(DataDir()/(Label+(Reduced?TEXT(".lod"):TEXT(".bank")))))){
        UE_LOG(LogTemp,Error,TEXT("Missing bank %s"),*Label);return;
    }
    FMemoryReader stream(bytes);
    uint32 magic=0,count=0;stream<<magic<<count;
    if(magic!=0x41535431||count>5000)return;
    for(uint32 j=0;j<count;j++){
        uint32 k=0,kind=0,n=0,ni=0;
        stream<<k<<kind<<n<<ni;
        const bool portrait=kind>=5;
        const int stride=portrait?52:28;
        if(k>=120||!k||kind>=12||ni%3||!n||n>4000000||ni>12000000||stream.Tell()+k+stride*n+4*ni>stream.TotalSize()){
            UE_LOG(LogTemp,Error,TEXT("Invalid mesh record %u in %s"),j,*Label);
            return;
        }
        char key[120]={};stream.Serialize(key,k);
        const FString part(UTF8_TO_TCHAR(key));
        const bool vault=part.StartsWith(TEXT("SVault"));
        const bool inverted=part==TEXT("SVault1");
        int finish=kind;
        if(part==TEXT("SFloor0")||part==TEXT("SSurf0")||part==TEXT("SSurf1"))finish=8;
        else if(part.StartsWith(TEXT("SFloor")))finish=kind==4?7:5;
        else if(part.StartsWith(TEXT("SSurf"))||part.StartsWith(TEXT("SBank"))||part==TEXT("STower"))finish=6;
        else if(part==TEXT("SLine0")||part==TEXT("SCarve"))finish=11;
        else if(kind==1)finish=9;
        else if(kind==0&&Label==TEXT("actors")&&part.EndsWith(TEXT("_0")))finish=10;
        UStaticMesh* m=NewObject<UStaticMesh>(GetTransientPackage(),NAME_None,RF_Transient);
        m->GetStaticMaterials().Add(FStaticMaterial(vault&&Squall?Squall:portrait?Portraits[kind-5]:Fin[finish],TEXT("Body")));
        m->GetStaticMaterials()[0].UVChannelData=FMeshUVChannelInfo(333.33f);
        FMeshDescription desc; FStaticMeshAttributes attr(desc);attr.Register();
        FMeshDescriptionBuilder b;b.SetMeshDescription(&desc); b.SetNumUVLayers(1);
        b.ReserveNewVertices(n);
        auto group=b.AppendPolygonGroup(TEXT("Body"));
        desc.ReserveNewVertexInstances(n);desc.ReserveNewTriangles(ni/3);
        b.SuspendMeshDescriptionIndexing();
        for(uint32 i=0;i<n;++i){
            float f[6];uint8 c[4];stream.Serialize(f,24);stream.Serialize(c,4);
            FVector pt(f[0],f[1],f[2]),N(f[3],f[4],f[5]),T,B;
            if(!N.Normalize())N=FVector::UpVector;
            N.FindBestAxisVectors(T,B);
            auto id=b.AppendInstance(b.AppendVertex(pt));
            if(portrait){
                float uv[6];stream.Serialize(uv,sizeof(uv));
                FVector tangent(uv[2],uv[3],uv[4]);
                if(tangent.Normalize())T=tangent;
                b.SetInstanceTangentSpace(id,N,T,uv[5]<0?-1:1);
                b.SetInstanceUV(id,{uv[0],uv[1]});
            }else{
                b.SetInstanceTangentSpace(id,N,T,1);
                if(inverted&&pt.SizeSquared()<FMath::Square(17900.)){
                    // The turned lip and the underside sit inside 179 metres.
                    // Project the moving detail along the current, continuous
                    // across the north seam, leaving the eclipse untextured.
                    const double Current=pt.X+.45*pt.Z;
                    const double Drift=pt.Y+610*FMath::Sin(Current*.00068);
                    b.SetInstanceUV(id,{.5+Drift*.000028,.36+Current*.000030});
                    c[3]=185;
                }else if(vault){
                    // Two mirrored quadrants on either side of the eclipse. Keep
                    // the disc, stars, horizon and pole free of texture seams.
                    const double Azi=FMath::Atan2(pt.Y,pt.X);
                    const double Z=pt.Z/26000.;
                    const double U=.5+FMath::Asin(FMath::Sin(2*Azi))*.29;
                    const double VCoord=FMath::Clamp(.78-Z*1.05,.04,.96);
                    b.SetInstanceUV(id,{U,VCoord});
                    c[3]=pt.Size()>24000?uint8(255*FMath::Clamp(FMath::Min((.72-Z)*4.,(Z+.08)*7.),0.,1.)):0;
                }else b.SetInstanceUV(id,{(pt.X+.47*pt.Z)*.00175,(pt.Y+.71*pt.Z)*.00175});
            }
            b.SetInstanceColor(id,FVector4f(c[0]/255.f,c[1]/255.f,c[2]/255.f,c[3]/255.f));
        }
        for(uint32 i=0;i<ni;i+=3){
            int32 a,d,e;stream<<a<<d<<e;
            if(uint32(a)>=n||uint32(d)>=n||uint32(e)>=n)return;
            if(a!=d&&a!=e&&d!=e)b.AppendTriangle(FVertexInstanceID(a),FVertexInstanceID(d),FVertexInstanceID(e),group);
        }
        b.ResumeMeshDescriptionIndexing();
        UStaticMesh::FBuildMeshDescriptionsParams cfg;
        cfg.bFastBuild=true; cfg.bCommitMeshDescription=false;cfg.bMarkPackageDirty=false;
        m->BuildFromMeshDescriptions({&desc},cfg);
        auto* C=NewObject<UInstancedStaticMeshComponent>(Root);
        C->SetMobility(EComponentMobility::Movable);
        C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->SetCanEverAffectNavigation(false);
        C->SetStaticMesh(m);// Distant skydomes, horizon geometry and view-mounted hands cannot
        // throw shadows onto the playable ground.
        C->SetCastShadow(kind!=3&&kind!=2&&Label!=TEXT("grips")&&!part.StartsWith(TEXT("SSurf"))&&!part.StartsWith(TEXT("SFloor"))&&part!=TEXT("SWheel")&&part!=TEXT("SHull"));
        Root->AddInstanceComponent(C); C->RegisterComponent();
        if(Reduced){
            auto* Original=Batches.Find(FName(key));
            if(!Original){UE_LOG(LogTemp,Error,TEXT("Missing near mesh %s"),*part);return;}
            Original->Distant=C;
        }else Batches.FindOrAdd(FName(key)).Component=C;
    }
    UE_LOG(LogTemp,Display,TEXT("ASTRA loaded %s: %u meshes"),*Label,count);
}
void Put(const char* name,FVector at,FRotator rot=FRotator::ZeroRotator,FVector scale=FVector::OneVector){
    const FName key(name);
    if(auto* batch=Batches.Find(key))batch->Next.Emplace(rot,at*100,scale);
    else if(!Absent.Contains(key)){Absent.Add(key);UE_LOG(LogTemp,Warning,TEXT("Unknown mesh %s"),*key.ToString());}
}
USkeletalMeshComponent* Pet=nullptr;
bool PetDraw=false;
FVector Rime(FVector p,float yaw,float size){
    if(!Pet)return p;
    PetDraw=true;
    Pet->SetWorldTransform(FTransform(FRotator(0,yaw-90,0),p*100,FVector(size)));
    return Pet->GetSocketLocation(TEXT("Tether"))*.01;
}
void LoadArt(){
    int i=0;
    for(auto name:{TEXT("matte"),TEXT("metal"),TEXT("glow"),TEXT("sky"),TEXT("ice"),TEXT("shore"),TEXT("basalt"),TEXT("quartz"),TEXT("breaker"),TEXT("alloy"),TEXT("brocade"),TEXT("shell")}){
        auto path=FString::Printf(TEXT("/Game/AstralArt/M_%s.M_%s"),name,name);
        Fin[i++]=LoadObject<UMaterialInterface>(nullptr,*path);
        if(!Fin[i-1])UE_LOG(LogTemp,Error,TEXT("Material unavailable %s"),*path);
    }
    auto* weather=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_Squall.M_Squall"));
    auto* sky=FImageUtils::ImportFileAsTexture2D(DataDir()/TEXT("storm.png"));
    if(weather&&sky){
        auto* cloud=UMaterialInstanceDynamic::Create(weather,Root);
        cloud->SetTextureParameterValue(TEXT("Clouds"),sky);
        Squall=cloud;
    }else UE_LOG(LogTemp,Error,TEXT("Missing storm layer"));
    auto* parent=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_Portrait.M_Portrait"));
    for(int actor=0;actor<7;actor++){
        auto* cloth=UMaterialInstanceDynamic::Create(parent,Root);
        for(const auto* suffix:{TEXT(""),TEXT("_normal")}){
            const auto path=FString::Printf(TEXT("/Game/AstralArt/actor%d%s.actor%d%s"),actor,suffix,actor,suffix);
            auto* atlas=LoadObject<UTexture2D>(nullptr,*path);
            if(!atlas||!cloth){UE_LOG(LogTemp,Error,TEXT("Missing character finish %s"),*path);}
            else cloth->SetTextureParameterValue(*suffix?TEXT("Grain"):TEXT("Dye"),atlas);
        }
        Portraits[actor]=cloth?static_cast<UMaterialInterface*>(cloth):Fin[0];
    }
    for(auto label:{TEXT("shore"),TEXT("actors"),TEXT("court"),TEXT("light"),TEXT("grips"),TEXT("sorcery"),TEXT("aegis"),TEXT("passage")})Bank(label);
    if(!FParse::Param(FCommandLine::Get(),TEXT("FullMeshes")))Bank(TEXT("distance"),true);
    Pet=NewObject<USkeletalMeshComponent>(Root);
    Root->AddInstanceComponent(Pet);
    Pet->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Pet->SetSkeletalMesh(LoadObject<USkeletalMesh>(nullptr,TEXT("/Game/Rime/Rime.Rime")));
    Pet->RegisterComponent();
    Pet->PlayAnimation(LoadObject<UAnimSequence>(nullptr,TEXT("/Game/Rime/Prowl.Prowl")),true);
    Pet->SetVisibility(false);
}
