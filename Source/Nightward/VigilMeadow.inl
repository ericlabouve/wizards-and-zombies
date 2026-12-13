// Starling Meadow uses the same metre-based path, seals and collision walls as
// the simulation. Its permanent surfaces are batched by material.
constexpr uint32 MeadowTurf = 0x768b4b, MeadowTrail = 0xa48f64, MeadowStone = 0x9a9881;
constexpr uint32 MeadowBark = 0x695944, MeadowEnamel = 0x65583d;
constexpr uint32 MeadowWater = 0x436f70, MeadowVault = 0x47504d, MeadowLimestone = 0xb9af98;
constexpr uint32 MeadowFlowers = Foliage|0x92b26e, MeadowBoard = 0x375147;

constexpr uint32 WoodlandBark[] = {0x775c43,0x74674d};
constexpr uint32 WoodlandCrown[] = {Foliage|0x80934f,Foliage|0x98a16a};

// A tree is indexed, textured in two sections and normalized to one unit tall.
struct FWoodlandTree
{
    FSection Part[2];
    bool Read(const TArray<uint8>& Bytes)
    {
        if(Bytes.Num()<8 || FMemory::Memcmp(Bytes.GetData(),"NWTR",4)!=0) return false;
        int Cursor=4;
        auto Take=[&](void* Out,int Count){
            if(Count>Bytes.Num()-Cursor) return false;
            FMemory::Memcpy(Out,Bytes.GetData()+Cursor,Count);Cursor+=Count;return true;
        };
        uint32 Version;
        if(!Take(&Version,4) || Version!=1)return false;
        for(auto& S:Part)
        {
            uint32 N,I;
            if(!Take(&N,4)||!Take(&I,4)||N==0||N>65535||I==0||I>100000||I%3)return false;
            for(uint32 V=0;V<N;++V)
            {
                float P[8];
                if(!Take(P,sizeof(P)))return false;
                S.Points.Add(FVector(P[0],P[1],P[2]));
                const FVector Normal=FVector(P[3],P[4],P[5]).GetSafeNormal();
                S.Normals.Add(Normal.IsNearlyZero()?Up:Normal);
                S.UV.Add(FVector2D(P[6],P[7]));
            }
            for(uint32 K=0;K<I;++K)
            {
                uint16 Index;
                if(!Take(&Index,sizeof(Index))||Index>=N)return false;
                S.Indices.Add(Index);
            }
        }
        return Cursor==Bytes.Num();
    }

    void Place(FGeometry& G,int Species,FVector At,float Horizontal,float Height,float Yaw) const
    {
        const double C=FMath::Cos(Yaw),S=FMath::Sin(Yaw);
        auto Rotate=[&](const FVector& V,double XY,double Z){
            return FVector((V.X*C-V.Y*S)*XY,(V.X*S+V.Y*C)*XY,V.Z*Z);
        };
        for(int Section=0;Section<2;++Section){
            const FSection& Source=Part[Section];
            FSection& Dest=G.Sections.FindOrAdd(Section?WoodlandCrown[Species]:WoodlandBark[Species]);
            const int Start=Dest.Points.Num();
            for(int K=0;K<Source.Points.Num();++K){
                Dest.Points.Add(At+Rotate(Source.Points[K],Horizontal,Height));
                const FVector Normal=Rotate(Source.Normals[K],1./Horizontal,1./Height).GetSafeNormal();
                Dest.Normals.Add(Normal);
                FVector Tangent,V;Normal.FindBestAxisVectors(Tangent,V);
                Dest.Tangents.Add(FProcMeshTangent(Tangent,false));
            }
            Dest.UV.Append(Source.UV);
            for(const int32 I:Source.Indices)Dest.Indices.Add(Start+I);
        }
    }
};

void MeadowWoodland(FGeometry& G,int Species,const FWoodlandTree& Tree)
{
    // Stand within the four existing hedge colliders. Open trails retain
    // their sight lines, and near crowns have depth when approached from either side.
    const Night::V Sites[2][2]={{{-20,0},{5.7f,0}},{{0,9.5f},{0,-21.2f}}};
    const float Heights[2][2]={{680,670},{620,680}},Angles[2][2]={{1,-1.2f},{1.64f,.35f}};
    for(int K=0;K<2;++K)
        Tree.Place(G,Species,Position(Sites[Species][K],-.025f),Heights[Species][K]*.82f,
                   Heights[Species][K],Angles[Species][K]);
}

void MeadowSpray(FGeometry& G,FVector Base,float W,float H,int Cell,float Turn)
{
    auto& S=G.Sections.FindOrAdd(MeadowFlowers);
    const FVector2D A((Cell%2)*.5+.002,(Cell/2)*.5+.002),B=A+FVector2D(.496,.496);
    for(int I=0;I<2;++I)
    {
        const FVector Side=Radial(Turn+I*PI*.5f)*W*.5, Top=Base+Up*H;
        S.ImageQuad(Top-Side,Top+Side,Base+Side,Base-Side,A,B);
    }
}

void MeadowTree(FGeometry& G, FVector At, FRandomStream& R)
{
    const float H=R.FRandRange(540,830),Radius=H*.045f;
    const FVector Fork=At+FVector(R.FRandRange(-20,20),R.FRandRange(-20,20),H*.58);
    G.Rod(At,Fork,Radius,Radius*.57f,MeadowBark,8);
    for(int I=0;I<5;++I)
    {
        const FVector D=Radial(I*1.257f+R.FRandRange(-.33,.33)),Elbow=Fork+D*H*.17+Up*H*.16;
        const FVector Crown=Elbow+D*H*.12+Up*H*R.FRandRange(.17,.28);
        G.Rod(Fork,Elbow,Radius*.55f,Radius*.32f,MeadowBark,6);
        G.Rod(Elbow,Crown,Radius*.32f,3,MeadowBark,5);
        MeadowSpray(G,Crown-Up*H*.25,H*.65,H*.56,I%2,R.FRand()*PI);
    }
}

void MeadowSign(FGeometry& G, Night::V Where)
{
    const FVector P=Position(Where);
    for(int Side : {-1,1})
    {
        const FVector Post=P+FVector(0,Side*142,0);
        G.Box(Post+Up*109,FVector(17,17,218),MeadowBark);
        G.Rod(Post+Up*214,Post+Up*232,13,2,MeadowEnamel,6);
        G.Box(Post+FVector(-1,0,91),FVector(21,20,4),Gold);
    }
    G.Box(P+Up*153,FVector(23,294,131),MeadowEnamel);
    auto& Face=G.Sections.FindOrAdd(MeadowBoard);
    auto Point=[&](float Y,float Z){return P+FVector(-13,Y,Z);};
    Face.ImageQuad(Point(-144,216),Point(144,216),Point(144,90),Point(-144,90),
                   FVector2D(0,0),FVector2D(1,1));
}

void MeadowGate(FGeometry& G,float Half)
{
    const uint32 Wood=MeadowBark;
    for(int I=0;I<=8;++I)
    {
        const float Y=FMath::Lerp(-Half+11,Half-11,I/8.f);
        const float H=127+14*FMath::Cos(I*.786);
        G.Box(FVector(0,Y,H*.5),FVector(9,12,H),Wood);
        G.Rod(FVector(0,Y,H),FVector(0,Y,H+15),7,0,MeadowEnamel,4);
    }
    for(float Z : {34.f,104.f}) G.Box(FVector(-5,0,Z),FVector(7,Half*2,9),Wood);
    G.Rod(FVector(-9,-Half+8,29),FVector(-9,Half-8,109),4,4,MeadowEnamel,5);
    G.Gem(FVector(-10,0,116),10,16,Star);
}

void MeadowEntrance(FGeometry& G)
{
    const FVector P=Position(Night::meadowEntrance),Side(0,1,0),Front(1,0,0);
    for(int S : {-1,1})
    {
        for(int I=0;I<5;++I)
        {
            G.Box(P+Side*(S*187)+Up*(24+I*48),FVector(101,61+(I%2)*13,46),MeadowStone);
        }
        G.Box(P+Side*(S*215)-Front*149+Up*93,FVector(284,36,186),MeadowStone);
        G.Box(P+Side*(S*191)+Up*252,FVector(109,82,26),MeadowStone);
        G.Rod(P+Side*(S*181)+Front*59+Up*212,P+Side*(S*181)+Front*77+Up*191,4,3,MeadowEnamel);
        G.Gem(P+Side*(S*181)+Front*76+Up*172,9,18,Star);
        // Pointed voussoirs turn around the mouth. Mortar gaps survive the silhouette.
        for(int I=0;I<9;++I)
        {
            const float T0=(I+.03f)/9,T1=(I+.965f)/9;
            auto Corner=[&](float T,float Outside,float Depth){
                const float Angle=T*1.27f;
                const float Width=154.f*(1-FMath::Sin(Angle)/FMath::Sin(1.27f));
                const float Height=264+135*FMath::Sin(T*PI*.5f);
                return P+Side*S*(Width+Outside*(1-T*.77f))+Up*(Height+Outside*T)+Front*Depth;
            };
            auto& Stone=G.Sections.FindOrAdd(MeadowStone);
            const FVector A=Corner(T0,0,52),B=Corner(T1,0,52),C=Corner(T1,36,52),D=Corner(T0,36,52);
            if(S==1)Stone.Quad(D,C,B,A);else Stone.Quad(A,B,C,D);
            const FVector Back=Front*99;
            if(S==1) Stone.Quad(A,B,B-Back,A-Back);else Stone.Quad(B,A,A-Back,B-Back);
            if(S==1) Stone.Quad(C,D,D-Back,C-Back);else Stone.Quad(D,C,C-Back,D-Back);
            Stone.Quad(D,A,A-Back,D-Back);
        }
    }
    // The masonry tunnel follows the steps into the hillside. Its arched
    // interior frames a recessed door and the last lantern at the landing.
    auto ArchPoint=[&](float Angle,float Depth){
        const float Drop=FMath::Max(0.f,Depth)*.36f;
        return P-Front*Depth+Side*(151*FMath::Cos(Angle))+Up*(252+133*FMath::Sin(Angle)-Drop);
    };
    for(int Depth=-45;Depth<325;Depth+=37)
    {
        for(int I=0;I<15;++I)
        {
            const float A=I*PI/15,B=(I+1)*PI/15;
            auto& Inner=G.Sections.FindOrAdd(MeadowVault);
            Inner.Quad(ArchPoint(B,Depth),ArchPoint(B,Depth+37),ArchPoint(A,Depth+37),ArchPoint(A,Depth));
        }
        if((Depth+45)%74==0)for(int I=0;I<10;++I)
            G.Rod(ArchPoint(I*PI/10,Depth),ArchPoint((I+1)*PI/10,Depth),7,7,MeadowStone,5);
    }
    for(int I=0;I<12;++I)
    {
        const FVector Step=P-Front*(13+I*27)-Up*(7+I*11);
        G.Box(Step,FVector(29,314,16),I%3?MeadowStone:MeadowLimestone);
        G.Box(Step+Front*14+Up*5,FVector(3,313,3),MeadowLimestone);
    }
    for(int S : {-1,1})
    {
        // Deep walls close the sides right down to the floor of the vault.
        G.Box(P+Side*(S*164)-Front*173+Up*44,FVector(364,25,370),MeadowVault);
        const int Courses=S<0?12:9;
        for(int J=0;J<Courses;++J)
        {
            const int Count=J%2==0?3:2;
            for(int K=0;K<Count;++K)
            {
                if(J==Courses-1 && K==Count-1)continue;
                const float Width=119.f/Count;
                const FVector Center=P+Side*(S*219+(K+.5f-Count*.5f)*Width)-Front*35+Up*(22+J*39);
                G.Box(Center,FVector(207,Width-1.8f,36.8),J%4==1?MeadowLimestone:MeadowStone);
            }
        }
        G.Box(P+Side*(S*220)-Front*38+Up*196,FVector(214,128,13),MeadowLimestone);
        MeadowSpray(G,P+Side*(S*258)-Front*66,95,162,1,S*1.39f);
        const FVector Lamp=P+Side*(S*191)+Front*86+Up*177;
        G.Rod(Lamp+Up*48,Lamp+Up*21,2,2,MeadowEnamel,5);
        G.Rod(Lamp+Up*20,Lamp+Up*12,6,15,MeadowEnamel,5);
        G.Rod(Lamp-Up*19,Lamp-Up*21,13,8,MeadowEnamel,5);
        for(int K=0;K<4;++K){
            const FVector Frame=Lamp+Radial(K*PI*.5+.6)*10;
            G.Rod(Frame-Up*19,Frame+Up*13,1.5,1.5,MeadowEnamel,4);
        }
        G.Gem(Lamp,8,16,Star);
    }
    // A returned wall and broken lintel obscure daylight above the passage.
    G.Box(P-Front*174+Up*373,FVector(330,337,56),MeadowStone);
    G.Box(P-Front*163+Up*407,FVector(299,348,18),MeadowLimestone);
    for(int I=0;I<7;++I)
    {
        const float H=23+17*FMath::Cos(.9f*I);
        G.Box(P+Side*(I-3)*48-Front*75+Up*(416+H*.5),FVector(143,46,H),MeadowStone);
    }
    G.Box(P-Front*330+Up*32,FVector(10,340,389),MeadowVault);
    G.Box(P-Front*322-Up*29,FVector(8,108,192),MeadowBark);
    G.Gem(P-Front*309+Side*71+Up*31,5,11,Star);
}

void MeadowBrook(FGeometry& G)
{
    const Night::V Points[]={{3.8f,-23.7f},{4.32f,-18.2f},{6.1f,-15.39f},{7.47f,-11.4f},
                             {9.36f,-8.79f},{14.08f,-7.62f},{18.66f,-8.28f},{24.3f,-6.06f}};
    FVector PreviousA,PreviousB;
    for(int Seg=0;Seg+1<UE_ARRAY_COUNT(Points);++Seg)
    {
        const FVector A=Position(Points[FMath::Max(0,Seg-1)]),B=Position(Points[Seg]);
        const FVector C=Position(Points[Seg+1]),D=Position(Points[FMath::Min(int(UE_ARRAY_COUNT(Points))-1,Seg+2)]);
        for(int J=Seg?1:0;J<=10;++J)
        {
            const float T=J*.1f;
            const FVector At=(B*2+(C-A)*T+(A*2-B*5+C*4-D)*T*T+(D-A+(B-C)*3)*T*T*T)*.5+Up*2;
            const FVector Tangent=(C-A)+(A*2-B*5+C*4-D)*(2*T)+(D-A+(B-C)*3)*(3*T*T);
            const FVector Across=(Up^Tangent).GetSafeNormal();
            const int N=Seg*10+J;
            const float Width=66+13*FMath::Sin(N*.19f)+6*FMath::Cos(N*.69f);
            const FVector L=At+Across*Width+Up*.8*FMath::Sin(N*.91f),R=At-Across*Width;
            if(N)G.Sections.FindOrAdd(MeadowWater).Quad(PreviousB,R,L,PreviousA);
            PreviousA=L;PreviousB=R;
            if(N%3==0)
            {
                const FVector Rock=N%2?L:R;
                G.Rod(Rock-Up*4,Rock+Up*5,18+(N%19),12+(N%17),MeadowStone,7);
                if(N%9==0)MeadowSpray(G,Rock+Across*11,40,51,2,T);
            }
        }
    }
    const Night::V Stones[]={{6.55f,-11.18f},{7.23f,-10.98f},{7.91f,-10.85f},{8.55f,-10.67f}};
    for(const auto Stone : Stones)
        G.Rod(Position(Stone,-.015f),Position(Stone,.081f),42,35,MeadowStone,9);
}

void MeadowLandscape(FGeometry& G)
{
    auto& Turf=G.Sections.FindOrAdd(MeadowTurf);
    auto Grass=[&](float X0,float Z0,float X1,float Z1){
        Turf.Quad(Position({X0,Z0},-.025f),Position({X1,Z0},-.025f),
                  Position({X1,Z1},-.025f),Position({X0,Z1},-.025f));
    };
    // Leave a real cut in the turf so the stair treads disappear below grade.
    const Night::V Mouth=Night::meadowEntrance;
    Grass(-37,-37,37,Mouth.z);Grass(-37,Mouth.z,Mouth.x-1.59f,37);
    Grass(Mouth.x+1.59f,Mouth.z,37,37);Grass(Mouth.x-1.59f,Mouth.z+3.55f,Mouth.x+1.59f,37);
    const Night::V Route[]={{-13,22},{-15.6f,16.4f},{-15.4f,11.8f},{-11.4f,7.5f},{-11,0},{-12.1f,-6.4f},
        {-10.3f,-12.9f},{-5.7f,-14.2f},{0,-12},{5.1f,-11.3f},{10.6f,-9.3f},{13.5f,-5.5f},
        {13,0},{11.6f,5.7f},{12.4f,10.1f},{14.7f,15.1f},Mouth};
    auto& Path=G.Sections.FindOrAdd(MeadowTrail);
    for(int I=0;I+1<UE_ARRAY_COUNT(Route);++I)
    {
        const auto Left=[&](int J){
            const FVector Step=(Position(Route[FMath::Min(J+1,int(UE_ARRAY_COUNT(Route))-1)])-
                Position(Route[FMath::Max(0,J-1)])).GetSafeNormal();
            return (Up^Step)*(112+18*FMath::Sin(J*1.27f));
        };
        const FVector A=Position(Route[I]),B=Position(Route[I+1]),L=Left(I),R=Left(I+1);
        Path.Quad(A-L,B-R,B+R,A+L);
    }
    FRandomStream R(7893);
    for(int I=0;I<Night::meadowArena.count;++I)
    {
        const auto& Wall=Night::meadowArena.walls[I];
        if(Wall.h<2.49f || Wall.h>2.51f)continue; // Signs and vault use their own silhouettes.
        const FVector Center=Position({Wall.x,Wall.z});
        const FVector Along=Wall.w>Wall.d?FVector(0,1,0):FVector(1,0,0);
        const float Length=FMath::Max(Wall.w,Wall.d)*100;
        const int Rows=FMath::CeilToInt(Length/75);
        for(int K=0;K<Rows;++K){
            const FVector At=Center+Along*(Length*((K+.5f)/Rows-.5f));
            const FVector Size=Along.X>0?FVector(Length/Rows-2,75,80):FVector(75,Length/Rows-2,80);
            G.Box(At+Up*39,Size,MeadowStone);
            MeadowSpray(G,At+Up*35,R.FRandRange(103,146),R.FRandRange(123,170),K%2,R.FRand()*PI);
        }
    }
    // The ring of low rails marks the walkable boundary beneath the hills.
    for(int I=0;I<4;++I)
    {
        const FVector Out=Radial(I*PI*.5f),Across=Up^Out;
        for(int J=0;J<17;++J)
        {
            const FVector A=Out*2430+Across*((J-8.5f)*286),B=A+Across*286;
            G.Rod(A,A+Up*(101+J%11),8,7,MeadowBark,5);
            for(const float H : {45.f,82.f}) G.Rod(A+Up*H,B+Up*(H+6*FMath::Sin(J)),5,5,MeadowBark,5);
            if(J%2==0)MeadowSpray(G,A+Out*37,146,91,1,R.FRand()*PI);
        }
    }
    for(int I=0;I<26;++I)
    {
        const Night::V Step{-23.3f+I*.89f,Night::meadowSafeLine+.11f*float(FMath::Sin(I*1.91f))};
        G.Rod(Position(Step,-.009f),Position(Step,.045f),19+(I%4)*2,17+(I%3)*2,MeadowStone,6);
        if(I%5==0 && FMath::Abs(Step.x+14)>1.7f)
            G.Rod(Position(Step),Position(Step,.48f),13,10,MeadowStone,6);
    }
    MeadowBrook(G);
    for(int I=0;I<4;++I)for(int J=0;J<9;++J)
    {
        const FVector Out=Radial(I*PI*.5),Across=Up^Out,At=Out*R.FRandRange(2820,3310)+Across*((J-4)*715+R.FRandRange(-160,160));
        MeadowTree(G,At,R);
    }
    for(int I=0;I<470;++I)
    {
        const Night::V Here{R.FRandRange(-25,25),R.FRandRange(-25,25)};
        float Near=1.e6f;
        for(int J=0;J+1<UE_ARRAY_COUNT(Route);++J)
        {
            const auto AB=Route[J+1]-Route[J],AP=Here-Route[J];
            const auto Gap=AP-AB*FMath::Clamp(AP.dot(AB)/AB.dot(AB),0.f,1.f);
            Near=FMath::Min(Near,Gap.dot(Gap));
        }
        if(Near<1.6f || (Here-Mouth).length()<3)continue;
        const bool Flower=I%3==0;
        MeadowSpray(G,Position(Here),R.FRandRange(26,60),R.FRandRange(18,45),Flower?3:2,R.FRand()*PI);
    }
    for(const auto Sign : Night::meadowSigns) MeadowSign(G,Sign);
    MeadowEntrance(G);
}
