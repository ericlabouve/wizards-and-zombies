// Included inside FSceneState. One colour atlas and one smooth-skinned mesh
// cover the horse, human guide, tack and antlers. The source rig's hoof IK is
// sampled by Tools/export-centaur.mjs and blended by actual distance traveled.
struct FCentaurVertex
{
    FVector3f P, N;
    uint16 Primary, Secondary;
    float Blend;
};
struct FCentaurBone
{
    int Parent=-1;
    FVector3f Rest=FVector3f::ZeroVector, P=FVector3f::ZeroVector, Offset=FVector3f::ZeroVector;
    FQuat4f Q=FQuat4f::Identity;
    FVector3f X, Y, Z;
    FVector3f Rotate(FVector3f V)const{return X*V.X+Y*V.Y+Z*V.Z;}
};
struct FCentaurFrame { float Bob; int QuatOffset; };
TArray<FCentaurVertex> CentaurVerts;
TArray<FCentaurBone> CentaurBones;
TArray<FCentaurFrame> CentaurFrames;
TArray<FQuat4f> CentaurPoses;
TArray<FVector> CentaurPoints,CentaurNormals;
TArray<FVector2D> CentaurEmptyUV;
TArray<FColor> CentaurEmptyColors;
TArray<FProcMeshTangent> CentaurEmptyTangents;
FMesh* CentaurMesh=nullptr;
int CentaurHead=-1,CentaurClipSize=0;
bool bCentaurPlaced=false,bCentaurRiding=false;
float CentaurYaw=0,CentaurBob=0,CentaurStride=0,CentaurSpeed=0,CentaurHeadTurn=0,CentaurUploadIn=0;
Night::V LastCentaur={};

bool BuildCentaur()
{
    TArray<uint8> Data;
    const FString Path=FPaths::ProjectContentDir()/TEXT("Data/centaur.bin");
    if(!FFileHelper::LoadFileToArray(Data,*Path) || Data.Num()<20 ||
       FMemory::Memcmp(Data.GetData(),"NCG1",4)!=0) return false;
    const uint8* Cursor=Data.GetData()+4;
    auto Int=[&](){int32 V;FMemory::Memcpy(&V,Cursor,4);Cursor+=4;return V;};
    auto Float=[&](){float V;FMemory::Memcpy(&V,Cursor,4);Cursor+=4;return V;};
    auto Vector=[&](){const float X=Float(),Y=Float(),Z=Float();return FVector3f(X,Y,Z);};
    const int Verts=Int(),Indices=Int(),Bones=Int(),Frames=Int();
    if(Verts<3||Verts>100000||Indices<3||Indices>600000||Indices%3||Bones<1||Bones>64||Frames<2||Frames>256) return false;
    const int64 Size=20LL+40LL*Verts+4LL*Indices+48LL*Bones+3LL*Frames*(4+16*Bones);
    if(Size!=Data.Num())return false;
    TArray<FVector2D> UV;
    TArray<int32> Tris;
    UV.SetNumUninitialized(Verts);Tris.SetNumUninitialized(Indices);
    CentaurVerts.SetNum(Verts);CentaurPoints.SetNumUninitialized(Verts);CentaurNormals.SetNumUninitialized(Verts);
    for(int I=0;I<Verts;++I)
    {
        auto& V=CentaurVerts[I];V.P=Vector();V.N=Vector();
        const float U=Float(),T=Float();UV[I]=FVector2D(U,T);
        FMemory::Memcpy(&V.Primary,Cursor,2);FMemory::Memcpy(&V.Secondary,Cursor+2,2);Cursor+=4;
        V.Blend=Float();
        if(V.Primary>=Bones||V.Secondary>=Bones||!FMath::IsFinite(V.Blend)||V.Blend<0||V.Blend>1||
           V.P.ContainsNaN()||V.N.ContainsNaN()||V.P.SizeSquared()>4.e7f)return false;
        CentaurPoints[I]=FVector(V.P);CentaurNormals[I]=FVector(V.N);
    }
    for(int32& Id:Tris){Id=Int();if(Id<0||Id>=Verts)return false;}
    CentaurBones.SetNum(Bones);
    for(int I=0;I<Bones;++I)
    {
        auto& B=CentaurBones[I];
        ANSICHAR Name[33]={};FMemory::Memcpy(Name,Cursor,32);Cursor+=32;
        if(FCStringAnsi::Strcmp(Name,"head")==0)CentaurHead=I;
        B.Parent=Int();B.Rest=Vector();
        if((I==0?B.Parent!=-1:B.Parent<0||B.Parent>=I)||B.Rest.ContainsNaN())return false;
    }
    CentaurFrames.SetNumUninitialized(3*Frames);
    CentaurPoses.SetNumUninitialized(3*Frames*Bones);
    for(int F=0;F<CentaurFrames.Num();++F)
    {
        auto& Frame=CentaurFrames[F];Frame.Bob=Float();Frame.QuatOffset=F*Bones;
        if(!FMath::IsFinite(Frame.Bob)||FMath::Abs(Frame.Bob)>75)return false;
        for(int J=0;J<Bones;++J)
        {
            const float X=Float(),Y=Float(),Z=Float(),W=Float();
            auto& Q=CentaurPoses[Frame.QuatOffset+J];Q=FQuat4f(X,Y,Z,W);
            if(Q.ContainsNaN()||!Q.IsNormalized())return false;
        }
    }
    CentaurClipSize=Frames;
    FGeometry Empty;
    CentaurMesh=MeshAt(Empty,FVector::ZeroVector,true);
    CentaurMesh->CreateMeshSection(0,CentaurPoints,Tris,CentaurNormals,UV,CentaurEmptyColors,CentaurEmptyTangents,false);
    CentaurMesh->SetMaterial(0,Paint(CentaurSkin));
    CentaurMesh->SetVisibility(false);
    return true;
}

struct FCentaurSample { const FCentaurFrame* A; const FCentaurFrame* B; float Mix; };
FCentaurSample CentaurSample(int Clip,float Phase)const
{
    const float At=FMath::Frac(Phase)*CentaurClipSize;
    const int First=FMath::Min(int(At),CentaurClipSize-1), Base=Clip*CentaurClipSize;
    return {&CentaurFrames[Base+First],&CentaurFrames[Base+(First+1)%CentaurClipSize],At-First};
}

void DrawCentaur(const Night::Simulation& Game,float Dt)
{
    if(!CentaurMesh)return;
    const Night::V Here=Game.centaurPosition(),Dir=Game.centaur.dir;
    const float DesiredYaw=FMath::RadiansToDegrees(FMath::Atan2(-Dir.x,Dir.z));
    const bool Riding=Game.centaur.riding;
    const bool Changed=!bCentaurPlaced||bCentaurRiding!=Riding;
    if(Changed)
    {
        CentaurYaw=DesiredYaw;CentaurSpeed=CentaurStride=0;CentaurUploadIn=0;
        bCentaurRiding=Riding;
        if(!bCentaurPlaced){CentaurMesh->SetVisibility(true);bCentaurPlaced=true;}
    }
    else if(Dt>0)
    {
        const float Speed=Riding?FMath::Min(10.f,(Here-LastCentaur).length()/Dt):0.f;
        CentaurSpeed+=(Speed-CentaurSpeed)*(1-FMath::Exp(-13.f*Dt));
        CentaurYaw+=FMath::FindDeltaAngleDegrees(CentaurYaw,DesiredYaw)*(1-FMath::Exp(-15.f*Dt));
    }
    if(Changed||Dt>0)LastCentaur=Here;
    CentaurMesh->SetWorldLocationAndRotation(Position(Here,Riding?Game.jumpHeight:0.f),FRotator(0,CentaurYaw,0));
    const float Gait=FMath::Clamp(CentaurSpeed/5.4f,0.f,1.f);
    const float Gallop=Ease((CentaurSpeed-5.4f)/3.6f);
    CentaurStride=FMath::Frac(CentaurStride+Dt*(1.65f+.52f*Gallop)*Gait);
    const auto Idle=CentaurSample(0,Game.age/6),Canter=CentaurSample(1,CentaurStride),Run=CentaurSample(2,CentaurStride);
    auto Height=[](const FCentaurSample& S){return FMath::Lerp(S.A->Bob,S.B->Bob,S.Mix);};
    CentaurBob=FMath::Lerp(Height(Idle),FMath::Lerp(Height(Canter),Height(Run),Gallop),Gait);
    const Night::V Delta=Game.party[0].p-Here;
    const float Range2=Delta.dot(Delta);
    const float Look=FMath::RadiansToDegrees(FMath::Atan2(-Delta.x,Delta.z));
    const float Turn=!Riding&&Range2<37?FMath::Clamp(FMath::FindDeltaAngleDegrees(CentaurYaw,Look),-38.f,38.f):0.f;
    CentaurHeadTurn+=(Turn-CentaurHeadTurn)*(1-FMath::Exp(-5.f*Dt));

    // Move the root every tick. A distant, idle guide needs far fewer skin uploads.
    CentaurUploadIn-=Dt;
    if(CentaurUploadIn>0&&!Changed)return;
    CentaurUploadIn=Riding?0:Range2<64?1.f/32:Range2<324?1.f/18:1.f/9;
    for(int J=0;J<CentaurBones.Num();++J)
    {
        auto& B=CentaurBones[J];
        auto Rotation=[&](const FCentaurSample& S){
            return FQuat4f::Slerp(CentaurPoses[S.A->QuatOffset+J],CentaurPoses[S.B->QuatOffset+J],S.Mix);
        };
        FQuat4f Local=Rotation(Idle);
        if(Gait>0)
        {
            FQuat4f Moving=Rotation(Canter);
            if(Gallop>0)Moving=FQuat4f::Slerp(Moving,Rotation(Run),Gallop);
            Local=FQuat4f::Slerp(Local,Moving,Gait);
        }
        if(J==CentaurHead)Local=FQuat4f(FVector3f(0,0,1),FMath::DegreesToRadians(CentaurHeadTurn))*Local;
        if(B.Parent<0){B.Q=Local;B.P=B.Rest+FVector3f(0,0,CentaurBob);}
        else
        {
            const auto& Parent=CentaurBones[B.Parent];
            B.Q=Parent.Q*Local;B.P=Parent.P+Parent.Rotate(B.Rest-Parent.Rest);
        }
        B.X=B.Q.GetAxisX();B.Y=B.Q.GetAxisY();B.Z=B.Q.GetAxisZ();
        B.Offset=B.P-B.Rotate(B.Rest);
    }
    for(int I=0;I<CentaurVerts.Num();++I)
    {
        const auto& V=CentaurVerts[I];const auto& A=CentaurBones[V.Primary];
        FVector3f P=A.Rotate(V.P)+A.Offset,N=A.Rotate(V.N);
        if(V.Blend>0)
        {
            const auto& B=CentaurBones[V.Secondary];
            P+=(B.Rotate(V.P)+B.Offset-P)*V.Blend;
            N+=(B.Rotate(V.N)-N)*V.Blend;
        }
        CentaurPoints[I]=FVector(P);CentaurNormals[I]=FVector(N);
    }
    CentaurMesh->UpdateMeshSection(0,CentaurPoints,CentaurNormals,CentaurEmptyUV,CentaurEmptyColors,CentaurEmptyTangents);
}
