// Included inside namespace Vigil after the geometry helpers. All geometry is in
// centimetres in Unreal, with the dragon facing local -X at rest.
constexpr uint32 DragonSkin = VertexPaint | 0x040001;
constexpr uint32 DragonColors[] = {Lit|0xffbb46,Lit|0xff5422,Lit|0x81efac};

struct FDragonBone
{
    FString Name;
    int Parent=-1;
    FVector Pivot=FVector::ZeroVector;
    FGeometry Geometry;
    FMesh* Part=nullptr;
};

bool LoadDragonBones(int Map,TArray<FDragonBone>& Bones)
{
    const FString Base=FPaths::ProjectContentDir()/FString::Printf(TEXT("Data/dragon%d"),Map);
    TArray<uint8> Rig,Mesh;
    if(!FFileHelper::LoadFileToArray(Rig,*(Base+TEXT(".rig"))) || Rig.Num()<4 ||
       !FFileHelper::LoadFileToArray(Mesh,*(Base+TEXT(".bin"))) || Mesh.Num()<8) return false;
    uint32 Count=0,VCount=0,ICount=0;
    FMemory::Memcpy(&Count,Rig.GetData(),4);
    FMemory::Memcpy(&VCount,Mesh.GetData(),4);
    FMemory::Memcpy(&ICount,Mesh.GetData()+4,4);
    if(Count<1 || Count>64 || Rig.Num()!=4+48*Count || !VCount || !ICount || ICount%3 ||
       VCount>300000 || ICount>1500000 || 8ull+uint64(VCount)*45+uint64(ICount)*4!=uint64(Mesh.Num())) return false;
    TArray<FDragonBone> Result;
    Result.SetNum(Count);
    for(uint32 J=0;J<Count;J++)
    {
        const uint8* Src=Rig.GetData()+4+48*J;
        ANSICHAR Text[33]={};
        FMemory::Memcpy(Text,Src,32);
        auto& Bone=Result[J];
        Bone.Name=UTF8_TO_TCHAR(Text);
        FMemory::Memcpy(&Bone.Parent,Src+32,4);
        if((J==0 && Bone.Parent!=-1) || (J>0 && (Bone.Parent<0 || Bone.Parent>=int(J)))) return false;
        float P[3];FMemory::Memcpy(P,Src+36,12);
        Bone.Pivot=FVector(-P[2],P[0],P[1])*100;
        if(Bone.Pivot.ContainsNaN() || Bone.Pivot.SizeSquared()>4.e7 || Bone.Name.IsEmpty())return false;
    }
    const uint8* VData=Mesh.GetData()+8;
    const uint8* IData=VData+VCount*36;
    const uint8* Tags=IData+ICount*4;
    const uint8* UVs=Tags+VCount;
    TArray<int32> Look[2];
    Look[0].Init(-1,VCount);Look[1].Init(-1,VCount);
    for(uint32 I=0;I<ICount;I+=3)
    {
        uint32 Tri[3];FMemory::Memcpy(Tri,IData+I*4,12);
        if(Tri[0]>=VCount || Tri[1]>=VCount || Tri[2]>=VCount)return false;
        const uint8 J=Tags[Tri[0]];
        if(J>=Count || J!=Tags[Tri[1]] || J!=Tags[Tri[2]]) return false;
        FVertex First;FMemory::Memcpy(&First,VData+Tri[0]*36,36);
        const int bGlow=FMath::Max3(First.R,First.G,First.B)>1.02f ? 1 : 0;
        auto& S=Result[J].Geometry.Sections.FindOrAdd(bGlow ? VertexPaint|Lit|0xffffff : DragonSkin);
        for(uint32 V:Tri)
        {
            int32& Target=Look[bGlow][V];
            if(Target<0)
            {
                FVertex A;FMemory::Memcpy(&A,VData+V*36,36);
                const FVector Point=FVector(-A.Z,A.X,A.Y)*100;
                const FVector Normal(-A.NZ,A.NX,A.NY);
                if(Point.ContainsNaN() || Normal.ContainsNaN() || Point.SizeSquared()>4.e7)return false;
                Target=S.Points.Add(Point-Result[J].Pivot);
                S.Normals.Add(Normal);
                float Pair[2];FMemory::Memcpy(Pair,UVs+V*8,8);
                S.UV.Add(FVector2D(Pair[0],1-Pair[1]));
                S.Colors.Add(FLinearColor(A.R,A.G,A.B).ToFColor(false));
            }
            S.Indices.Add(Target);
        }
    }
    // The UV differential follows each scute, horn and wing membrane while
    // the bone rotates. Geometry-only tangents cannot follow the atlas seams.
    for (auto& Bone : Result)
        if (FSection* Skin = Bone.Geometry.Sections.Find(DragonSkin)) Skin->PortraitTangents();
    Bones=MoveTemp(Result);
    return true;
}

void DragonFallback(int Map,TArray<FDragonBone>& Bones)
{
    const uint32 Scale[]={0x343d4d,0x302b30,0x3d5143};
    const uint32 Ivory[]={0xc3a36e,0x9e765d,0xb2b18b};
    const uint32 Hide=Scale[Map],Bone=Ivory[Map],Accent=DragonColors[Map];
    auto Joint=[&](const FString& Name,int Parent,FVector Pivot)->int
    {
        int I=Bones.AddDefaulted();
        Bones[I].Name=Name;Bones[I].Parent=Parent;Bones[I].Pivot=Pivot;
        return I;
    };
    Joint(TEXT("body"),-1,Up*190);
    auto& Torso=Bones[0].Geometry;
    Torso.Rod(FVector(138,0,-12),FVector(36,0,-3),61,83,Hide,14);
    Torso.Rod(FVector(36,0,-3),FVector(-91,0,18),83,69,Hide,14);
    for(int I=0;I<7;++I)
    {
        const FVector Spine(107-I*30,0,55+I*2);
        Torso.Rod(Spine,Spine+FVector(21,0,39+I*3),12,0,Bone,6);
        for(int Side:{-1,1})
        {
            const FVector Shoulder=Spine+FVector(-10,Side*64,-42);
            Torso.Rod(Spine,Shoulder,10,8,Bone,7);
            Torso.Rod(Shoulder,Spine+FVector(16,Side*41,-112),8,4,Bone,7);
        }
    }
    const int Neck=Joint(TEXT("neck"),0,FVector(-78,0,211));
    Bones[Neck].Geometry.Rod(FVector::ZeroVector,FVector(-45,0,43),60,36,Hide,12);
    const int Neck2=Joint(TEXT("neck2"),Neck,FVector(-121,0,250));
    Bones[Neck2].Geometry.Rod(FVector::ZeroVector,FVector(-36,0,39),38,29,Hide,10);
    const int Head=Joint(TEXT("head"),Neck2,FVector(-156,0,284));
    auto& Skull=Bones[Head].Geometry;
    Skull.Rod(FVector(24,0,8),FVector(-26,0,17),25,35,Bone,10);
    Skull.Rod(FVector(-24,0,17),FVector(-72,0,8),34,18,Bone,10);
    for(int Side:{-1,1})
    {
        Skull.Gem(FVector(-30,Side*24,19),7,7,Accent);
        Skull.Rod(FVector(7,Side*23,29),FVector(33,Side*51,67),14,6,Bone);
        Skull.Rod(FVector(33,Side*51,67),FVector(54,Side*63,93),7,0,Bone);
        if(Map==2) Skull.Rod(FVector(31,Side*49,64),FVector(23,Side*77,83),6,0,Bone);
        for(int K=0;K<5;++K) Skull.Rod(FVector(-24-9*K,Side*(23-K),6),FVector(-29-9*K,Side*(23-K),-7-K%2*4),3,0,Bone,5);
    }
    const int Jaw=Joint(TEXT("jaw"),Head,FVector(-168,0,280));
    Bones[Jaw].Geometry.Rod(FVector(10,0,0),FVector(-52,0,0),17,11,Bone,8);
    for(int Side:{-1,1})
    {
        const FString S=Side<0?TEXT("L"):TEXT("R");
        const int Wing=Joint(TEXT("wing")+S,0,FVector(-58,Side*55,231));
        auto& Upper=Bones[Wing].Geometry;
        const FVector Elbow(32,Side*128,65);
        Upper.Rod(FVector::ZeroVector,Elbow,18,10,Hide,9);
        const int Sail=Joint(TEXT("sail")+S,Wing,FVector(-26,Side*183,296));
        auto& Wingtip=Bones[Sail].Geometry;
        FVector Prev=FVector(-12,-Side*14,-12);
        for(int D=0;D<4;++D)
        {
            const FVector Finger(5+D*62,Side*(276-35*D),54-36*D);
            Wingtip.Rod(FVector::ZeroVector,Finger,10,1,Bone,6);
            if(D>0)
            {
                auto& Web=Wingtip.Sections.FindOrAdd(Hide);
                const FVector Fold=(Prev+Finger)*.41-Up*16;
                Web.Face(FVector::ZeroVector,Prev,Fold);Web.Face(Fold,Prev,FVector::ZeroVector);
                Web.Face(FVector::ZeroVector,Fold,Finger);Web.Face(Finger,Fold,FVector::ZeroVector);
            }
            Prev=Finger;
        }
        for(int End=0;End<2;End++)
        {
            const FVector Hip(End?96:-72,Side*50,175);
            const int Leg=Joint(FString(End?TEXT("hind"):TEXT("fore"))+S,0,Hip);
            const FVector Knee(End?39:-18,Side*25,-86);
            Bones[Leg].Geometry.Rod(FVector::ZeroVector,Knee,29,18,Hide,9);
            const int Foot=Joint(FString(End?TEXT("hock"):TEXT("wrist"))+S,Leg,Hip+Knee);
            auto& Shin=Bones[Foot].Geometry;
            Shin.Rod(FVector::ZeroVector,FVector(-24,Side*9,-75),18,11,Hide,8);
            for(int Toe=-1;Toe<=1;Toe++) Shin.Rod(FVector(-24,Side*9,-75),FVector(-61,Side*10+Toe*11,-86),6,1,Bone,6);
        }
    }
    int Parent=0;
    for(int J=0;J<3;J++)
    {
        const int I=Joint(FString::Printf(TEXT("tail%d"),J+1),Parent,FVector(118+J*97,0,173-J*24));
        Bones[I].Geometry.Rod(FVector::ZeroVector,FVector(98,0,-24),41-J*12,29-J*12,Hide,9);
        Bones[I].Geometry.Gem(FVector(49,0,12),8,20,Bone);
        Parent=I;
    }
}

void DragonOval(FGeometry& G,FVector Center,FVector Radius,uint32 Color,bool Egg=false)
{
    auto& S=G.Sections.FindOrAdd(Color);
    auto Point=[&](int A,int B)
    {
        const float Lat=PI*A/10-PI*.5f,Lon=2*PI*B/14,Height=FMath::Sin(Lat);
        const float R=FMath::Cos(Lat)*(Egg ? 1-.19f*Height : 1.f);
        return Center+FVector(Radius.X*R*FMath::Cos(Lon),Radius.Y*R*FMath::Sin(Lon),Radius.Z*Height);
    };
    for(int A=0;A<10;A++) for(int B=0;B<14;B++)
        S.Quad(Point(A,B),Point(A,B+1),Point(A+1,B+1),Point(A+1,B));
}

void DragonHoard(FGeometry& G)
{
    FRandomStream R(1249);
    const uint32 Coin[]={Gold,0xe3bf72,0x99703c};
    G.Halo(Up*1.3,183,7,Gold);
    G.Halo(Up*1.4,165,2,Star);
    for(int I=0;I<12;I++){
        const FVector Ray=Radial(I*PI/6);
        G.Rod(Ray*159+Up*3,Ray*(I%3?108:63)+Up*3,8,0,Gold,4);
    }
    for(int Pile=0;Pile<4;Pile++)
    {
        const FVector At=Radial(Pile*1.62f+.58f)*(173+Pile*6);
        const FVector Crown=At+Up*21;
        DragonOval(G,At+Up*1,FVector(80,55,25),Coin[2]);
        for(int I=0;I<34;I++)
        {
            // Follow the mound's elliptical surface. A linear slope buries
            // most of the coin faces below the rounded top.
            const float A=R.FRand()*2*PI,D=FMath::Sqrt(R.FRand())*1.11f;
            const float Z=1+25*FMath::Sqrt(FMath::Max(0.f,1-D*D));
            const FVector P=At+FVector(80*D*FMath::Cos(A),55*D*FMath::Sin(A),Z);
            G.Rod(P,P+Up*(I%8?2.4f:9.f),6.8f,6.8f,Coin[I%3],8);
            if(I%11==0)G.Gem(P+Up*6,5,8,Star);
        }
        if(Pile==1)
        {
            G.Rod(Crown,Crown+Up*10,24,26,Gold,12);
            for(int I=0;I<7;I++){
                const FVector Tip=Crown+Radial(I*2*PI/7)*27+Up*(I%2?36:31);
                G.Rod(Crown+Radial(I*2*PI/7)*23+Up*9,Tip,6,1,Gold,5);
                G.Gem(Tip,4,6,Star);
            }
        }
        else if(Pile==2)
        {
            G.Rod(Crown,Crown+Up*5,18,12,Coin[1],12);
            G.Rod(Crown+Up*5,Crown+Up*21,5,4,Coin[1],8);
            G.Rod(Crown+Up*20,Crown+Up*45,5,23,Coin[1],12);
            G.Rod(Crown+Up*45,Crown+Up*47,19,19,Coin[2],12);
        }
    }
}

void DragonChain(FGeometry& G,FVector A,FVector B,float Sag)
{
    const FVector Dir=(B-A).GetSafeNormal(),Side=(Up^Dir).GetSafeNormal();
    for(int I=0;I<13;I++)
    {
        const float T=(I+.5f)/13;
        const FVector Center=FMath::Lerp(A,B,T)-Up*(Sag*FMath::Sin(PI*T));
        const FVector Small=I%2?Side:((Dir^Side).GetSafeNormal());
        FVector Last=Center+Dir*12;
        for(int K=1;K<=8;K++)
        {
            const float R=2*PI*K/8;
            const FVector P=Center+Dir*(12*FMath::Cos(R))+Small*(5*FMath::Sin(R));
            G.Rod(Last,P,2.2f,2.2f,0x735344,5); Last=P;
        }
    }
}

void DragonFurnace(FGeometry& G)
{
    const FVector Rear(188,66,0);
    G.Rod(Rear,Rear+Up*25,79,69,0x443533,8);
    G.Halo(Rear+Up*26,63,10,Flame);
    // Fractured channels radiate from the chained heart. Stepped ribs of
    // black iron frame a bright seam just above the paving.
    for(int I=0;I<9;I++){
        const FVector Ray=Radial(I*2*PI/9);
        const FVector From=Rear+Ray*73+Up*2;
        const FVector Joint=From+Ray*47+(Up^Ray)*(I%2?16:-16);
        const FVector End=Joint+Ray*(33+I%3*16)-(Up^Ray)*11;
        G.Rod(From,Joint,10,7,0x443533,5);
        G.Rod(From+Up*8,Joint+Up*5,5,3,Flame,5);
        G.Rod(Joint+Up*5,End,3,0,Flame,5);
    }
    DragonOval(G,Rear+Up*88,FVector(38,31,54),0x95463b);
    DragonOval(G,Rear+FVector(-11,-4,115),FVector(28,29,33),0x974738);
    for(int I=0;I<6;I++)
    {
        const float A=I*PI/3;
        const FVector Out=Radial(A);
        const FVector At=Rear+Out*33+Up*(82+I%2*8);
        G.Rod(At,At+Out*7+Up*23,3,1,Flame,5);
        G.Rod(At,At-Out*3-Up*14,2,1,Flame,5);
    }
    for(int I=0;I<3;I++)
    {
        const FVector Post=Rear+Radial(I*PI*2/3+.59f)*173;
        G.Rod(Post,Post+Up*(138+I*21),15,12,0x443533,8);
        G.Rod(Post+Up*(129+I*21),Post+Up*(142+I*21),19,19,0xa77a4e,8);
        G.Gem(Post+Up*(162+I*21),12,23,Frost);
        DragonChain(G,Post+Up*(137+I*21),Rear+Up*109+Radial(I*2*PI/3)*29,30);
    }
}

void DragonClutch(FGeometry& G)
{
    const FVector Nest(134,-111,0);
    // Contour the nest with curling roots and thorn tips. Keep the clutch
    // in the same mesh so a relocation carries the whole brood with it.
    for(int I=0;I<7;I++){
        const float A=I*2*PI/7;
        const FVector Root=Nest+Radial(A)*71+Up*9;
        const FVector Arch=Nest+Radial(A+.36f)*105+Up*(23+I%4*7);
        G.Rod(Root,Arch,11,8,0x423638,6);
        G.Rod(Arch,Nest+Radial(A+.7f)*146+Up*3,8,2,0x423638,6);
        G.Rod(Arch,Arch+Up*(25+I%3*8)-Radial(A)*14,7,0,0xabb69c,5);
        G.Gem(Arch+Up*3,5,9,Jade);
    }
    for(int I=0;I<22;I++)
    {
        const float A=I*2*PI/22;
        const FVector A0=Nest+Radial(A)*(84+I%3*5);
        const FVector A1=Nest+Radial(A+.83f)*(91+I%4*4);
        G.Rod(A0+Up*(3+I%3*4),A1+Up*(10+I%2*8),4,2,0x483e31,6);
    }
    for(int I=0;I<4;I++)
    {
        const FVector P=Nest+Radial(I*1.65f)*(I==3?11:47)+Up*(32+I%2*4);
        DragonOval(G,P,FVector(22+I%2*2,21,33+I%2*4),I%2?0xabb69c:0x829583,true);
        for(int K=0;K<5;K++)
        {
            const float A=K*.56f+I*1.1f;
            const FVector From=P+Radial(A)*21+Up*(8-K*2);
            const FVector To=P+Radial(A+.56f)*21+Up*(4-K*2+K%2*6);
            G.Rod(From,To,1.6f,.7f,0x4b5b47,4);
            const FVector Glow=From+Radial(A)*2;
            G.Rod(Glow,To+Radial(A+.56f)*2,1.2f,.7f,Jade,4);
            if(K%2)G.Rod(Glow,Glow+Up*11-Radial(A)*3,1,0,Jade,4);
        }
    }
}
