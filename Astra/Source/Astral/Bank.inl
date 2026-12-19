// Convert each authored mesh once. Animation and the crowd share instances.
// Offset from new staff grip to its crystal. Legacy wand meshes were
// combined with the forearm and used the end point as their pivot.
inline static const FVector ArcaneTip[]={
#include "AtelierBind.inl"
};
static bool Sculpted(int school){
    return school>=0&&school<4&&!ArcaneTip[school].IsNearlyZero();
}
struct FBatch {
    UInstancedStaticMeshComponent *Component=nullptr;
    UInstancedStaticMeshComponent *Distant=nullptr;
    TArray<FTransform> Next,FarTransforms;
    TArray<uint8> FarLast;
    static constexpr int MotionWidth=12;
    TArray<float> Motion,FarMotion;
    bool NearFabricOnly=false;
    static void SendMotion(UInstancedStaticMeshComponent* mesh,TArray<float>& values){
        if(values.IsEmpty())return;
        const int count=mesh->GetInstanceCount();
        if(ensure(values.Num()==count*MotionWidth))
            mesh->SetCustomData(0,count-1,values,true);
        values.Reset();
    }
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
        // Avoid reading unbound data when an incomplete pose was submitted.
        if(!Motion.IsEmpty()&&!ensure(Motion.Num()==Next.Num()*MotionWidth))Motion.Reset();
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
                if(!Motion.IsEmpty()){
                    float* sample=Motion.GetData()+MotionWidth*i;
                    if(FarLast[i]){
                        if(!NearFabricOnly)FarMotion.Append(sample,MotionWidth);
                    }
                    else if(i!=NearCount)FMemory::Memcpy(Motion.GetData()+MotionWidth*NearCount,sample,MotionWidth*sizeof(float));
                }
                if(FarLast[i]) FarTransforms.Add(Pose);
                else {if(i!=NearCount)Next[NearCount]=Pose; ++NearCount;}
            }
            Next.SetNum(NearCount,EAllowShrinking::No);
            if(!Motion.IsEmpty())Motion.SetNum(NearCount*MotionWidth,EAllowShrinking::No);
            Upload(Distant,FarTransforms);
            SendMotion(Distant,FarMotion);
        }
        Upload(Component,Next);
        SendMotion(Component,Motion);
    }
};
TMap<FName,FBatch> Batches;
TSet<FName> Absent;
UMaterialInterface* Fin[12]{};
UMaterialInterface* Squall=nullptr;
UMaterialInterface* Portraits[7]{};
UMaterialInterface* Drape[7]{};
// Local positions are in centimetres relative to the head or belt pivot.
// The same continuous field binds coincident trim, lining and cloth across
// UV seams and both Blender detail meshes. A negative weight selects hair.
static float FabricWeight(int model,bool head,const FVector& point){
    const float x=point.X,y=FMath::Abs(point.Y),z=point.Z;
    auto ramp=[](float lo,float hi,float v){return FMath::SmoothStep(lo,hi,v);};
    if(!head){
        const float cloak=ramp(8,28,-x)*ramp(0,54,54-z);
        const float skirt=ramp(-8,78,-z);
        return FMath::Max(skirt,cloak*(.4f+.6f*skirt));
    }
    const float tips=ramp(0,32,5-z);
    const float outside=FMath::Max(ramp(9,23,y),ramp(8,24,-x));
    switch(model){
        case 0: return -tips*outside; // Elara, under the brim
        case 1: // Orren, short swept hair and the end of the beard
            return -.58f*ramp(0,15,10-z)*FMath::Max(ramp(8,17,-x),ramp(7,14,x)*ramp(2,10,-z));
        case 2: return -.82f*ramp(2,44,-z)*ramp(10,20,x); // front braids
        default: return -.93f*tips*ramp(11,32,y); // Sable, outside the hood
    }
}
// Only the tatters below the belt and the untextured strands hanging
// from the skull move. Keep the face, cervical collar and belt rigid.
static float DrownedWeight(int model,bool head,const FVector& point,bool painted){
    const float z=point.Z;
    if(head){
        if(painted||model==6||point.SizeSquared()<64.)return 0;
        return -.88f*FMath::SmoothStep(0.f,23.f,17.f-z);
    }
    const float length=model==6?34.f:24.f;
    return FMath::SmoothStep(0.f,length,1.5f-z);
}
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
        const bool actorPart=portrait&&part.Len()==4&&part[0]=='A'&&part[2]=='_';
        const bool sleeve=actorPart&&kind<9&&(part[3]=='3'||part[3]=='5');
        const bool drowned=actorPart&&kind>=9;
        const bool mobile=drowned?!Reduced&&(part[3]=='0'||(kind!=11&&part[3]=='1')):
            actorPart&&(part[3]=='0'||part[3]=='1'||sleeve);
        const bool fabric=mobile&&Drape[kind-5];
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
        m->GetStaticMaterials().Add(FStaticMaterial(fabric?Drape[kind-5]:vault&&Squall?Squall:portrait?Portraits[kind-5]:Fin[finish],TEXT("Body")));
        m->GetStaticMaterials()[0].UVChannelData=FMeshUVChannelInfo(333.33f);
        FMeshDescription desc; FStaticMeshAttributes attr(desc);attr.Register();
        FMeshDescriptionBuilder b;b.SetMeshDescription(&desc); b.SetNumUVLayers(fabric?3:1);
        b.ReserveNewVertices(n);
        auto group=b.AppendPolygonGroup(TEXT("Body"));
        desc.ReserveNewVertexInstances(n);desc.ReserveNewTriangles(ni/3);
        int mobileHair=0;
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
                const bool silk=sleeve&&!c[3]&&uv[1]<=-.999f;
                b.SetInstanceUV(id,{uv[0],silk?1.f:uv[1]});
                if(fabric&&sleeve){
                    // Blender writes untextured ribbon weights above V=2.
                    // Bank V is flipped. A virtual longitudinal coordinate
                    // follows the silk even when the wrist turns upright.
                    const float loose=silk?FMath::Clamp(-1.f-uv[1],0.f,1.f):0.f;
                    b.SetInstanceUV(id,{-34.f*loose,pt.Y},1);
                    b.SetInstanceUV(id,{-57.f*loose,loose},2);
                }else if(fabric&&drowned){
                    const float weight=DrownedWeight(kind-5,part[3]=='1',pt,c[3]!=0);
                    // Compress the ripple wavelength to the shorter oilcloth.
                    b.SetInstanceUV(id,{pt.X,pt.Y},1);
                    b.SetInstanceUV(id,{pt.Z*2.5,weight},2);
                }else if(fabric){
                    b.SetInstanceUV(id,{pt.X,pt.Y},1);
                    float weight=FabricWeight(kind-5,part[3]=='1',pt);
                    if(Sculpted(kind-5)&&part[3]=='1'){
                        const float loose=uv[0]<-.5f?1.f:0.f;
                        // The three heads have different pivot heights. Pin the
                        // hairline and gradually free the ends, including the
                        // short locks at the nape of Sable's neck.
                        const float root=kind==5?11.f:kind==7?15.f:20.f;
                        const float length=kind==5?30.f:kind==7?38.f:21.f;
                        weight=-loose*FMath::SmoothStep(0.f,length,root-float(pt.Z))*
                            (kind==8?.32f:kind==7?.77f:.98f);
                        if(uv[0]<=-1.99f){
                            // Felt shares the damped turn signal. Its
                            // bending mask is independent of hair length.
                            weight=FMath::Clamp(uv[0]+2.f,-.7f,0.f);
                        }else if(weight<-.04f)++mobileHair;
                    }
                    b.SetInstanceUV(id,{pt.Z,weight},2);
                }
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
        if(actorPart&&!Reduced&&part[3]=='1'&&Sculpted(kind-5)){
            UE_LOG(LogTemp,Display,TEXT("ASTRA SCULPT hero=%d moving=%d vertices=%u"),kind-5,mobileHair,n);
        }
        b.ResumeMeshDescriptionIndexing();
        UStaticMesh::FBuildMeshDescriptionsParams cfg;
        cfg.bFastBuild=true; cfg.bCommitMeshDescription=false;cfg.bMarkPackageDirty=false;
        m->BuildFromMeshDescriptions({&desc},cfg);
        auto* C=NewObject<UInstancedStaticMeshComponent>(Root);
        C->SetMobility(EComponentMobility::Movable);
        C->SetCollisionEnabled(ECollisionEnabled::NoCollision); C->SetCanEverAffectNavigation(false);
        if(fabric){
            const FVector extra(drowned?42:92);
            m->SetPositiveBoundsExtension(extra);
            m->SetNegativeBoundsExtension(extra);
            C->SetNumCustomDataFloats(FBatch::MotionWidth);
            C->SetEvaluateWorldPositionOffset(true);
        }
        C->SetStaticMesh(m);// Distant skydomes, horizon geometry and view-mounted hands cannot
        // throw shadows onto the playable ground.
        C->SetCastShadow(kind!=3&&kind!=2&&Label!=TEXT("grips")&&!part.StartsWith(TEXT("SSurf"))&&!part.StartsWith(TEXT("SFloor"))&&part!=TEXT("SWheel")&&part!=TEXT("SHull"));
        Root->AddInstanceComponent(C); C->RegisterComponent();
        if(Reduced){
            auto* Original=Batches.Find(FName(key));
            if(!Original){UE_LOG(LogTemp,Error,TEXT("Missing near mesh %s"),*part);return;}
            Original->Distant=C;
        }else{
            auto& batch=Batches.FindOrAdd(FName(key));
            batch.Component=C;batch.NearFabricOnly=drowned&&fabric;
        }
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
    auto* weave=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/AstralArt/M_Drape.M_Drape"));
    if(!weave)UE_LOG(LogTemp,Error,TEXT("Missing fabric material"));
    for(int actor=0;actor<7;actor++){
        auto* cloth=UMaterialInstanceDynamic::Create(parent,Root);
        auto* animated=weave?UMaterialInstanceDynamic::Create(weave,Root):nullptr;
        Drape[actor]=animated;
        for(const auto* suffix:{TEXT(""),TEXT("_normal")}){
            const auto path=FString::Printf(TEXT("/Game/AstralArt/actor%d%s.actor%d%s"),actor,suffix,actor,suffix);
            auto* atlas=LoadObject<UTexture2D>(nullptr,*path);
            if(!atlas||!cloth){UE_LOG(LogTemp,Error,TEXT("Missing character finish %s"),*path);}
            else{
                const FName parameter(*suffix?TEXT("Grain"):TEXT("Dye"));
                cloth->SetTextureParameterValue(parameter,atlas);
                if(animated)animated->SetTextureParameterValue(parameter,atlas);
            }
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
