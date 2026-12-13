// Dungeon models share immutable parts across every spawn of the same species.
// Their local forward direction follows the scanned actor rigs (-X).
constexpr uint32 Fossil=0xc1ac82, IronPlate=0x454451, Ink=0x282332;

void BoneHound(FModel& M)
{
    auto& Body=M.Parts[0];
    M.Joint[0]=FVector::ZeroVector;
    const FVector Haunch(35,0,60), Withers(-33,0,79);
    Body.Rod(Haunch,Withers,14,21,Ink,9);
    Body.Rod(Withers,FVector(-53,0,99),16,13,Fossil);
    Body.Rod(FVector(-46,0,99),FVector(-68,0,95),16,13,Fossil,9);
    Body.Rod(FVector(-61,0,93),FVector(-86,0,87),12,7,Fossil);
    Body.Rod(FVector(-59,0,82),FVector(-84,0,80),8,4,Fossil);
    Body.Rod(Haunch,FVector(72,0,71),8,6,Fossil);
    Body.Rod(FVector(72,0,71),FVector(96,3,64),6,1,Fossil);
    for(int S:{-1,1}){
        Body.Gem(FVector(-69,S*11,98),3.4f,4,Violet);
        Body.Rod(FVector(-50,S*9,104),FVector(-39,S*17,122),5,1,Fossil);
        for(int I=0;I<5;I++){
            const float X=-25+I*11,Z=77-I*2.2f;
            const FVector Rib(X+2,S*(19-I*.8f),Z-10);
            Body.Rod(FVector(X,0,Z+2),Rib,3.5f,3,Fossil,6);
            Body.Rod(Rib,FVector(X-2,S*9,Z-29+I*1.4f),3,1.3f,Fossil,6);
        }
        for(int I=0;I<3;I++)Body.Rod(FVector(-69-I*5,S*6,90),FVector(-71-I*5,S*6,82),2.6f,.4f,Fossil,5);
    }
    for(int I=1;I<=4;I++){
        const bool Front=I>=3;const float S=I%2?-1.f:1.f;
        const FVector Joint(Front?-30:35,S*13,Front?76:60);M.Joint[I]=Joint;
        auto& Leg=M.Parts[I];const FVector Knee(Front?8:-13,S*4,-27),Foot(Front?-2:12,S*2,-Joint.Z+5);
        Leg.Rod(FVector::ZeroVector,Knee,6,4.5f,Fossil);
        Leg.Gem(Knee,5,6,Fossil);
        Leg.Rod(Knee,Foot,4.2f,2.6f,Fossil);
        for(int Claw=-1;Claw<=1;Claw++)Leg.Rod(Foot,Foot+FVector(-10,Claw*3,-3),2.8f,.3f,IronPlate);
    }
}

void OssuarySentinel(FModel& M)
{
    auto& Torso=M.Parts[0];M.Joint[0]=FVector::ZeroVector;
    Torso.Rod(Up*83,Up*151,21,32,IronPlate,10);
    Torso.Rod(Up*142,Up*162,35,26,IronPlate,10);
    for(int I=0;I<5;I++)Torso.Rod(Up*(86+I*13),Up*(91+I*13),24+I,25+I,Gold,10);
    Torso.Rod(Up*158,Up*187,13,17,Fossil,10);
    Torso.Rod(Up*179,Up*196,19,11,IronPlate,9);
    for(int S:{-1,1}){
        Torso.Gem(FVector(-12,S*8,176),2.9f,4.1f,Violet);
        Torso.Rod(FVector(0,S*23,143),FVector(0,S*37,142),22,15,IronPlate);
        Torso.Rod(FVector(3,S*28,150),FVector(6,S*38,171),7,0,Fossil);
    }
    for(int I=1;I<=4;I++){
        const bool Arm=I>=3;const float S=I%2?-1.f:1.f;M.Joint[I]=FVector(0,S*(Arm?31:14),Arm?145:89);
        auto& Limb=M.Parts[I];
        const FVector Joint(-4,S*4,Arm?-29:-43),Tip(Arm?-18:-1,S*4,Arm?-58:-83);
        Limb.Rod(FVector::ZeroVector,Joint,Arm?12:14,8,IronPlate,9);
        Limb.Gem(Joint,10,11,Fossil);Limb.Rod(Joint,Tip,10,7,IronPlate);
        Limb.Rod(Tip,Tip+FVector(-13,0,-4),9,7,Fossil);
        if(I==4){ // The guard carries the door's broken black-iron lock as a buckler.
            Limb.Rod(Tip+FVector(0,S*8,6),Tip+FVector(0,S*15,6),27,24,IronPlate,8);
            Limb.Gem(Tip+FVector(0,S*17,6),8,10,Violet);
        }
    }
}

// Keep the same wall footprints in both views. Short coping stones show
// where the room boundaries are without hiding wizards behind tall masonry.
void CryptWalls(FGeometry& G,const Night::Arena& A,bool Cutaway)
{
    FRandomStream Rand(401);
    for(int I=0;I<A.count;++I){
        auto Wall=A.walls[I];
        if(Cutaway)Wall.h=FMath::Min(Wall.h,1.55f);
        Structure(G,0,Wall,Rand);
    }
    if(Cutaway){
        for(int Side=0;Side<4;Side++){
            const FVector Out=Radial(Side*PI/2);
            G.Box(Out*2412+Up*75,Side%2?FVector(4850,64,150):FVector(64,4850,150),Themes[0].Dark);
            G.Box(Out*2412+Up*155,Side%2?FVector(4850,72,10):FVector(72,4850,10),Themes[0].Trim);
        }
    }
}

void CryptVault(FGeometry& G,const Night::Arena& A,const FPalette& P)
{
    // A coffered ceiling, transverse ribs and burial niches enclose the navigable map.
    G.Box(Up*608,FVector(4850,4850,31),P.Dark);
    for(int Side=0;Side<4;Side++){
        const FVector Out=Radial(Side*PI/2),Along=Up^Out;
        G.Box(Out*2412+Up*282,Side%2?FVector(4850,64,564):FVector(64,4850,564),P.Dark);
        for(int I=-4;I<=4;I++){
            const FVector Pile=Out*2355+Along*I*502;
            G.Rod(Pile,Pile+Up*395,32,26,P.Trim,9);
            G.Rod(Pile+Up*388,Pile+Up*418,35,45,P.Stone,9);
            G.Rod(Pile+Up*411,Pile-Out*154+Up*575,27,17,P.Stone,8);
            G.Gem(Pile-Out*29+Up*223,7,20,Star);
        }
    }
    for(int I=0;I<5;I++){
        const auto& Gap=A.seals[I].holes[0];const FVector At=Position({Gap.x,Gap.z});
        const FVector Across=Gap.vertical?FVector(1,0,0):FVector(0,1,0);
        const float Reach=Gap.w*50+14;
        for(int S:{-1,1}){
            const FVector Jamb=At+Across*(S*Reach);
            G.Rod(Jamb,Jamb+Up*281,17,15,P.Trim,8);
            G.Rod(Jamb+Up*281,Jamb-Across*(S*Reach*.4f)+Up*374,15,12,P.Trim,8);
            G.Rod(Jamb-Across*(S*Reach*.4f)+Up*374,At+Up*407,12,11,P.Trim,8);
        }
        G.Gem(At+Up*390,10,19,Violet);
    }
}
