#include "VigilScene.h"
#include "Kismet/GameplayStatics.h"

#include "Simulation.h"
#include "Stormflight.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/World.h"
#include "Engine/LocalPlayer.h"
#include "Engine/Texture2D.h"
#include "GameFramework/Actor.h"
#include "GameFramework/PlayerController.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/FileHelper.h"
#include "ImageUtils.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"

namespace Vigil
{
using FMesh = UProceduralMeshComponent;
constexpr uint32 Lit = 0x1000000;
constexpr uint32 ActorAtlas = 0x10000000;
constexpr uint32 ActorSlotMask = 7u << 25;
constexpr uint32 AsterSlot = 7u;

constexpr bool IsUndeadAtlas(uint32 Key)
{
    const uint32 Slot = (Key & ActorSlotMask) >> 25;
    return (Key & ActorAtlas) && Slot >= 4 && Slot <= 6;
}

constexpr uint32 FigureSurface(uint32 Key, bool bAster)
{
    if (bAster && (Key & ActorAtlas))
        return (Key & ~ActorSlotMask) | (AsterSlot << 25);
    return Key;
}

constexpr uint32 SkyPlate = 0x20000000;
constexpr uint32 Foliage = 0x40000000;
constexpr uint32 VertexPaint = 0x80000000;
constexpr uint32 CentaurSkin = VertexPaint | 0x040002;
constexpr uint32 GripFinish = VertexPaint | 0x060000;
constexpr uint32 MirrorSilver = 0x9ac9d7;
constexpr uint32 Gold = 0xd7a34e;
constexpr uint32 Star = Lit | 0xffdf86;
constexpr uint32 Frost = Lit | 0x70e9ff;
constexpr uint32 Violet = Lit | 0xc36cff;
constexpr uint32 Jade = Lit | 0x52ffae;
constexpr uint32 Flame = Lit | 0xff7932;
constexpr uint32 Blood = Lit | 0xff3941;
const FVector Up(0, 0, 1);
// Rest landmarks exported by the close-up sculpt, in camera-local centimetres.
#include "NearGripData.inl"

FVector Position(Night::V P, float Height = 0)
{
    return FVector(-P.z * 100, P.x * 100, Height * 100);
}

FLinearColor Tint(uint32 Code)
{
    FLinearColor C = FLinearColor::FromSRGBColor(FColor((Code >> 16) & 255, (Code >> 8) & 255, Code & 255));
    if (Code & Lit)
    {
        C *= 5.f;
        C.A = 1.f;
    }
    return C;
}

FVector Radial(float Angle)
{
    return FVector(FMath::Cos(Angle), FMath::Sin(Angle), 0);
}

struct FSection
{
    TArray<FVector> Points, Normals;
    TArray<int32> Indices;
    TArray<FVector2D> UV;
    TArray<FColor> Colors;
    TArray<FProcMeshTangent> Tangents;

    void Face(FVector A, FVector B, FVector C)
    {
        const FVector Normal = ((B - A) ^ (C - A)).GetSafeNormal();
        if (Normal.IsNearlyZero()) return;
        const int32 First = Points.Num();
        Points.Append({A, B, C});
        Normals.Append({Normal, Normal, Normal});
        Indices.Append({First, First + 2, First + 1});
        const bool Floor = FMath::Abs(Normal.Z) > .68;
        FVector U = Floor ? FVector(0, 1, 0) : (Up ^ Normal).GetSafeNormal();
        FVector V = Floor ? FVector(1, 0, 0) : FVector(0, 0, -1);
        const bool Flip = ((Normal ^ U) | V) < 0;
        for (const FVector P : {A, B, C})
        {
            UV.Add(FVector2D(P | U, P | V) / (Floor ? 390. : 280.));
            Tangents.Add(FProcMeshTangent(U, Flip));
        }
    }

    void Quad(FVector A, FVector B, FVector C, FVector D)
    {
        Face(A, B, C);
        Face(A, C, D);
    }

    // Portrait UVs follow two scan views. Build their tangent frames once
    // when the rig loads, including the mirrored back and the UV seams.
    void PortraitTangents()
    {
        TArray<FVector> AlongU, AlongV;
        AlongU.Init(FVector::ZeroVector, Points.Num());
        AlongV.Init(FVector::ZeroVector, Points.Num());
        for (int32 I = 0; I < Indices.Num(); I += 3)
        {
            const int32 A = Indices[I], B = Indices[I+1], C = Indices[I+2];
            const FVector AB = Points[B] - Points[A], AC = Points[C] - Points[A];
            const FVector2D D = UV[B] - UV[A], E = UV[C] - UV[A];
            const double Determinant = D.X*E.Y-D.Y*E.X;
            if (FMath::Abs(Determinant) < 1.e-10) continue;
            const double Sign = Determinant < 0 ? -1. : 1.;
            const FVector U = (AB*E.Y-AC*D.Y)*Sign, V = (AC*D.X-AB*E.X)*Sign;
            for (const int32 Corner : {A,B,C})
            {
                AlongU[Corner] += U;
                AlongV[Corner] += V;
            }
        }
        Tangents.Reset(Points.Num());
        for (int32 I = 0; I < Points.Num(); ++I)
        {
            const FVector N = Normals[I].GetSafeNormal();
            FVector U = (AlongU[I] - N*(N|AlongU[I])).GetSafeNormal();
            if (U.IsNearlyZero())
            {
                FVector V;
                N.FindBestAxisVectors(U,V);
            }
            Tangents.Add(FProcMeshTangent(U, ((N^U)|AlongV[I]) < 0));
        }
    }

    void AppendTranslated(const FSection& Other,const FVector& Offset)
    {
        const int32 Start=Points.Num();
        for(const FVector& P : Other.Points) Points.Add(P+Offset);
        for(const int32 I : Other.Indices) Indices.Add(Start+I);
        Normals.Append(Other.Normals);
        Colors.Append(Other.Colors);
        UV.Append(Other.UV);
        Tangents.Append(Other.Tangents);
    }

    void ImageQuad(FVector A, FVector B, FVector C, FVector D, FVector2D UV0, FVector2D UV1)
    {
        const int32 Start = UV.Num();
        Quad(A, B, C, D);
        if (UV.Num() != Start + 6) return;
        const FVector2D TL(UV0.X, UV0.Y), TR(UV1.X, UV0.Y), BR(UV1.X, UV1.Y), BL(UV0.X, UV1.Y);
        UV[Start] = TL; UV[Start + 1] = TR; UV[Start + 2] = BR;
        UV[Start + 3] = TL; UV[Start + 4] = BR; UV[Start + 5] = BL;
    }
};

// Batch the entire stationary set by colour. Lengths below are centimetres.
struct FGeometry
{
    TMap<uint32, FSection> Sections;

    void Box(FVector Center, FVector Size, uint32 Color)
    {
        FSection& S = Sections.FindOrAdd(Color);
        const FVector D = Size * .5;
        for (int Axis = 0; Axis < 3; ++Axis)
        {
            FVector A(0), B(0), N(0);
            A[(Axis + 1) % 3] = D[(Axis + 1) % 3];
            B[(Axis + 2) % 3] = D[(Axis + 2) % 3];
            N[Axis] = D[Axis];
            const FVector P = Center + N, Q = Center - N;
            S.Quad(P-A-B, P+A-B, P+A+B, P-A+B);
            S.Quad(Q-A-B, Q-A+B, Q+A+B, Q+A-B);
        }
    }

    void Rod(FVector A, FVector B, float Start, float End, uint32 Color, int Sides = 7)
    {
        const FVector Axis = (B - A).GetSafeNormal();
        if (Axis.IsNearlyZero()) return;
        FVector U, V;
        Axis.FindBestAxisVectors(U, V);
        V = Axis ^ U;
        FSection& S = Sections.FindOrAdd(Color);
        FVector Previous = U;
        for (int I = 1; I <= Sides; ++I)
        {
            const float Angle = 2.f * PI * I / Sides;
            const FVector Next = U * FMath::Cos(Angle) + V * FMath::Sin(Angle);
            const FVector P = A + Previous * Start, Q = A + Next * Start;
            const FVector R = B + Next * End, T = B + Previous * End;
            S.Quad(P, Q, R, T);
            if (Start > 0) S.Face(A, Q, P);
            if (End > 0) S.Face(B, T, R);
            Previous = Next;
        }
    }

    void Gem(FVector P, float R, float H, uint32 Color)
    {
        Rod(P - Up * H, P, 0, R, Color, 5);
        Rod(P, P + Up * H, R, 0, Color, 5);
    }

    void Halo(FVector P, float Radius, float Width, uint32 Color)
    {
        FSection& S = Sections.FindOrAdd(Color);
        for (int I = 0; I < 48; ++I)
        {
            const FVector A = Radial(2 * PI * I / 48), B = Radial(2 * PI * (I + 1) / 48);
            const FVector Inner = P + A * (Radius - Width), Outer = P + A * Radius;
            const FVector Next = P + B * Radius, Rim = P + B * (Radius - Width);
            S.Quad(Inner, Outer, Next, Rim);
            S.Quad(Rim, Next, Outer, Inner);
        }
    }
};

struct FPalette
{
    uint32 Stone, Dark, Trim, Floor, Edge, Light, Glass, Fog, Moon;
};
const FPalette Themes[] = {
    {0x75849e, 0x30394f, 0xaab8ca, 0x596680, 0x64738b, Flame, Frost, 0x5c77a6, 0xc7dfff},
    {0x795750, 0x382c39, 0xbb8154, 0x644f53, 0x735c5b, Flame, Lit | 0xffb245, 0xa9513d, 0xffb477},
    {0x607b76, 0x283b43, 0x9bb49b, 0x40594e, 0x546f5c, Jade, Frost, 0x407a76, 0xbeffe9}
};

void LeafSpray(FGeometry& G, FVector P, float Width, float Height, int Cell, float Spin)
{
    FSection& Leaves = G.Sections.FindOrAdd(Foliage | 0x748d63);
    const FVector2D UV0((Cell & 1) * .5 + .002, (Cell / 2) * .5 + .002);
    const FVector2D UV1 = UV0 + FVector2D(.496,.496);
    for (int K = 0; K < 3; ++K)
    {
        const FVector Across = Radial(Spin + K * PI / 3) * Width * .5;
        const FVector Top = P + Up * Height * .60;
        const FVector Bottom = P - Up * Height * .40;
        Leaves.ImageQuad(Top-Across, Top+Across, Bottom+Across, Bottom-Across, UV0, UV1);
    }
}

void Tree(FGeometry& G, FVector Base, float R, float H, FRandomStream& Rand)
{
    const FVector Fork = Base + Up * H * .68 + Radial(Rand.FRand() * 6.28f) * R * .28;
    G.Rod(Base, Fork, R, R * .39f, 0x423638, 9);
    for (int J = 0; J < 6; ++J)
    {
        const FVector Out = Radial(J * PI / 3 + Rand.FRand() * .45f);
        const FVector Tip = Fork + Out * R * Rand.FRandRange(.8f, 1.7f) + Up * H * Rand.FRandRange(.18f, .5f);
        G.Rod(Fork - Up * H * .11, Tip, R * .29f, 7, 0x4a3e40);
        G.Rod(Tip, Tip + Up * 92 + Out * 61, 9, 0, 0x4a3e40, 5);
        LeafSpray(G, Tip, R * 3.1f, R * 2.65f, J % 2, J * .56f);
        if (J % 2 == 0) LeafSpray(G, Base + Out * R + Up * 28, R * 1.28f, R * .74f, 2, J * .7f);
        G.Rod(Base + Up * H * .35, Base + Out * R, R * .32f, 16, 0x4a3e40);
        if (J % 2) G.Gem(Tip - Up * R, 7, 18, Jade);
    }
}

void Structure(FGeometry& G, int Map, const Night::Block& Wall, FRandomStream& Rand)
{
    const FPalette& P = Themes[Map];
    const FVector Base = Position({Wall.x, Wall.z});
    const float W = Wall.w * 100, D = Wall.d * 100, H = Wall.h * 100;
    if (Map == 2 && Wall.h >= 4)
    {
        Tree(G, Base, FMath::Min(W, D) * .49f, H, Rand);
        return;
    }
    G.Box(Base + Up * H * .5, FVector(D, W, H), P.Stone);
    G.Box(Base + Up * 14, FVector(D + 8, W + 8, 28), P.Dark);
    G.Box(Base + Up * (H - 18), FVector(D + 7, W + 7, 18), P.Dark);
    G.Box(Base + Up * (H - 6), FVector(D + 12, W + 12, 12), P.Trim);
    const bool Barrier = Wall.d < 1.f || Wall.w < 1.f;
    if (Barrier)
    {
        if (Wall.w < 1.f)
        {
            for (float X = -D * .5f + 40; X < D * .5f; X += 85)
            {
                G.Box(Base + FVector(X, 0, H * .5), FVector(12, W + 7, H - 47), P.Trim);
                G.Box(Base + FVector(X, 0, H * .59), FVector(4, W + 9, H * .4), P.Glass);
            }
            return;
        }
        for (int I = -1; I <= 1; I += 2)
        {
            const FVector End = Base + FVector(0, I * (W * .5 - 22), 0);
            G.Box(End + Up * H * .5, FVector(D + 14, 44, H + 25), P.Dark);
            G.Gem(End + Up * (H + 29), 16, 33, P.Glass);
        }
        for (float Y = -W * .5f + 75; Y < W * .5f - 40; Y += 92)
        {
            G.Box(Base + FVector(0, Y, H * .5), FVector(D + 3, 12, H - 47), P.Trim);
            G.Box(Base + FVector(0, Y, H * .59), FVector(D + 5, 4, H * .4), P.Glass);
        }
        return;
    }
    for (int I : {-1, 1})
    {
        for (int J : {-1, 1})
        {
            const FVector Corner = Base + FVector(I * (D * .5 - 14), J * (W * .5 - 14), 0);
            G.Box(Corner + Up * H * .5, FVector(34, 34, H - 14), P.Dark);
            G.Box(Corner + Up * H * .6, FVector(35, 35, 7), Gold);
            if (H >= 400) G.Rod(Corner + Up * H, Corner + Up * (H + 86), 22, 0, P.Trim);
        }
    }
    if (Map == 1)
    {
        for (int I : {-1, 1})
        {
            for (float Y = -W * .5f + 55; Y < W * .5f - 35; Y += 31)
                G.Box(Base + FVector(I * (D * .5 + 1), Y, H * .48), FVector(4, 10, H * .48), Flame);
        }
        const float R = FMath::Min(W, D) * .31f;
        G.Rod(Base + Up * H, Base + Up * (H + 64), R, R * .84f, P.Dark, 12);
        G.Rod(Base + Up * (H + 64), Base + Up * (H + 67), R * .72f, R * .72f, Flame, 12);
        for (int J = 0; J < 7; ++J)
            G.Gem(Base + Up * (H + Rand.FRandRange(80, 240)) + Radial(float(J)) * R * .45, 3, 11, Star);
    }
    else if (H >= 400)
    {
        G.Rod(Base + Up * H, Base + Up * (H + 194), 94, 0, P.Dark, 8);
        for (int J : {-1, 1})
        {
            G.Box(Base + FVector(J * (D * .5 + 2), 0, H * .5), FVector(6, 64, H - 134), P.Dark);
            G.Box(Base + FVector(J * (D * .5 + 6), 0, H * .5), FVector(3, 10, H - 160), P.Glass);
        }
    }
    else
    {
        G.Box(Base + Up * (H + 3), FVector(D * .65, W * .82, 7), P.Dark);
        G.Gem(Base + Up * (H + 32), 18, 40, P.Glass);
    }
}

void Arch(FGeometry& G, FVector Center, FVector Across, FVector Out, const FPalette& P)
{
    // Each voussoir follows the pointed intrados and has its own recessed mortar joint.
    for (int Side : {-1, 1}) for (int K = 0; K < 9; ++K)
    {
        const float T0 = (K + .035f) / 9, T1 = (K + .965f) / 9;
        auto Stone = [&](float T, float Thickness)
        {
            const float Span = 211 * (1 - T * T);
            const float Height = 400 + 290 * T - 30 * T * T;
            const FVector Normal = (Across * (Side * (290 - 60 * T)) + Up * (422 * T)).GetSafeNormal();
            return Center + Across * (Side * Span) + Up * Height + Normal * Thickness;
        };
        const FVector Ring[] = {Stone(T0,0),Stone(T1,0),Stone(T1,38),Stone(T0,38)};
        FSection& Face = G.Sections.FindOrAdd(K % 4 ? P.Stone : P.Trim);
        const FVector Depth = Out * 32;
        const FVector Mid = (Ring[0]+Ring[1]+Ring[2]+Ring[3])*.25;
        auto Surface = [&](FVector A,FVector B,FVector C,FVector D,FVector Normal)
        {
            if ((((B-A) ^ (C-A)) | Normal) > 0) Face.Quad(A,B,C,D);
            else Face.Quad(D,C,B,A);
        };
        for (int J = 0; J < 4; ++J)
        {
            const FVector A = Ring[J], B = Ring[(J+1)%4];
            Surface(A-Depth,B-Depth,B+Depth,A+Depth,(A+B)*.5-Mid);
        }
        for (const float Sign : {-1.f,1.f})
            Surface(Ring[0]+Sign*Depth,Ring[1]+Sign*Depth,Ring[2]+Sign*Depth,Ring[3]+Sign*Depth,Sign*Out);
    }
    G.Box(Center + Up * 681, FVector(74, 49, 59), P.Trim);
}

// Beyond the cloister, a high west front and an open crossing tower break
// through the nearer arcade. All distances here lie outside the playable yard.
void AbbeyWestFront(FGeometry& G, const FPalette& P)
{
    const FVector Base(3380,0,0);
    G.Box(Base+Up*575,FVector(670,1580,1150),P.Stone);
    const FVector Front=Base-FVector(335,0,0);
    // A pitched slate nave, its eaves and ridge read above the low arcade.
    FSection& Roof=G.Sections.FindOrAdd(P.Dark);
    const FVector L=Front+FVector(-14,-820,1140),R=Front+FVector(-14,820,1140);
    const FVector Ridge=Front+FVector(-14,0,1700),Run(1150,0,0);
    Roof.Quad(L,L+Run,Ridge+Run,Ridge);
    Roof.Quad(R,Ridge,Ridge+Run,R+Run);
    Roof.Face(L,Ridge,R);
    G.Rod(Ridge,Ridge+Run,17,17,P.Trim,6);
    for (int Side : {-1,1})
    {
        const FVector Eave=Side<0?L:R;
        G.Rod(Eave,Ridge,21,21,P.Trim,6);
        G.Rod(Eave,Eave+Run,15,15,P.Trim,6);
        // Open belfry carries its spire on four piers. The bell is visible
        // through the space beneath the head beam, including in silhouette.
        const FVector T=Base+FVector(-40,Side*943,0);
        const float Sill=Side<0?1240.f:1080.f;
        G.Box(T+Up*(Sill*.5),FVector(410,430,Sill),P.Stone);
        G.Box(T+Up*Sill,FVector(452,472,42),P.Trim);
        for (int A : {-1,1}) for (int B : {-1,1})
        {
            const FVector Foot=T+FVector(A*166,B*177,Sill+18);
            G.Rod(Foot,Foot+Up*348,42,35,P.Stone,8);
            G.Rod(Foot+Up*313,Foot+Up*348,48,49,P.Trim,8);
        }
        const FVector Upper=T+Up*(Sill+370);
        G.Box(Upper,FVector(450,470,62),P.Trim);
        G.Rod(Upper,Upper+Up*(Side<0?595:345),266,3,P.Dark,8);
        G.Rod(T+Up*(Sill+200),T+Up*(Sill+292),79,38,P.Dark,12);
        G.Rod(T+Up*(Sill+184),T+Up*(Sill+200),88,76,P.Trim,12);
        G.Rod(T+Up*(Sill+292),T+Up*(Sill+346),10,10,P.Dark,6);
        for (int Bay=0; Bay<3; ++Bay)
        {
            const FVector High=T+FVector(86+Bay*292,Side*170,748-Bay*76);
            const FVector Low=High+FVector(0,Side*420,-230);
            G.Rod(High,Low,48,68,P.Stone,5);
            G.Rod(Low-Up*525,Low+Up*68,71,55,P.Stone,6);
            G.Rod(Low+Up*68,Low+Up*202,62,1,P.Trim,6);
        }
    }
    // The rose window sits proud of its tympanum, facing the courtyard.
    const FVector Rose=Front+FVector(-22,0,1176);
    G.Rod(Rose+FVector(7,0,0),Rose,207,207,P.Dark,24);
    for (int I=0; I<20; ++I)
    {
        const double A=I*2.*PI/20,B=(I+1)*2.*PI/20;
        const FVector Axis(0,FMath::Cos(A),FMath::Sin(A)), Next(0,FMath::Cos(B),FMath::Sin(B));
        const FVector Face=Rose-FVector(8,0,0);
        G.Rod(Face+Axis*209,Face+Next*209,13,13,P.Trim,6);
        G.Rod(Face+Axis*104,Face+Next*104,6,6,P.Stone,6);
        if (I%2==0) G.Rod(Face+Axis*26,Face+Axis*203,7,5,P.Trim,6);
    }
}

void CinderfallCastingHouse(FGeometry& G,const FPalette& P)
{
    const FVector Hearth(3420,-655,0);
    G.Rod(Hearth,Hearth+Up*394,340,361,P.Stone,16);
    G.Rod(Hearth+Up*394,Hearth+Up*716,361,452,P.Stone,16);
    G.Rod(Hearth+Up*716,Hearth+Up*1330,452,205,P.Dark,16);
    G.Rod(Hearth+Up*1330,Hearth+Up*1476,205,188,P.Stone,16);
    for (int I=0; I<5; ++I)
    {
        const float Z=720+I*126,R=455-I*51;
        G.Rod(Hearth+Up*Z,Hearth+Up*(Z+16),R+7,R+7,P.Trim,16);
    }
    // Blast enters through copper-lined nozzles around the lower furnace.
    for (int I=0; I<10; ++I)
    {
        const FVector Axis=Radial(I*PI/5);
        const FVector Nozzle=Hearth+Axis*358+Up*400;
        G.Rod(Nozzle,Nozzle+Axis*67,46,58,P.Dark,10);
        G.Rod(Nozzle+Axis*67,Nozzle+Axis*70,43,43,Flame,10);
        G.Rod(Nozzle+Axis*70,Nozzle+Axis*70+Up*142,29,29,P.Trim,8);
    }
    // The return duct runs over the burden platform into a separate stack.
    const FVector Stack=Hearth+FVector(210,1050,0);
    G.Rod(Stack,Stack+Up*1880,142,85,P.Stone,16);
    G.Rod(Stack+Up*1838,Stack+Up*1890,101,106,P.Trim,16);
    G.Rod(Stack+Up*1890,Stack+Up*1892,81,81,P.Dark,16);
    const FVector Elbow=Hearth+Up*1590;
    G.Rod(Hearth+Up*1440,Elbow,79,79,P.Dark,12);
    G.Rod(Elbow,Elbow+FVector(0,780,0),79,79,P.Dark,12);
    G.Rod(Elbow+FVector(0,780,0),Stack+Up*1310,79,79,P.Dark,12);
    for (int I=0; I<4; ++I)
    {
        const FVector Flange=Elbow+FVector(0,110+I*180,0);
        G.Rod(Flange,Flange+FVector(0,13,0),91,91,P.Trim,12);
    }
    // An overhead ladle crane is visible through its open triangular truss.
    const FVector Gantry(2850,360,1190);
    const FVector Step(0,185,0),Depth(104,0,0);
    for (int Side : {-1,1})
    {
        const FVector End=Gantry+Step*8+Side*Depth,Start=Gantry+Side*Depth;
        G.Rod(Start,End,16,16,P.Dark,6);
        G.Rod(Start+Up*160,End+Up*160,16,16,P.Dark,6);
        for (int I=0; I<8; ++I)
        {
            const FVector A=Start+Step*I,B=A+Step;
            G.Rod(A+Up*((I%2)*160),B+Up*((1-I%2)*160),11,11,P.Trim,5);
        }
        for (FVector Foot : {Start,End})
        {
            G.Rod(Foot-Up*1190,Foot+Up*160,39,24,P.Dark,6);
            G.Rod(Foot+Up*160-Side*2*Depth,Foot+Up*160,20,20,P.Dark,6);
        }
    }
    const FVector Trolley=Gantry+Step*5;
    G.Box(Trolley+Up*20,FVector(270,128,66),P.Dark);
    const FVector Ladle=Trolley-Up*480;
    for (int Side : {-1,1})
    {
        G.Rod(Trolley+Depth*Side*.50,Ladle+Depth*Side,4.5f,4.5f,P.Trim,5);
        G.Rod(Ladle+Depth*Side,Ladle+Up*56,8,8,P.Dark,6);
    }
    G.Rod(Ladle-Up*93,Ladle+Up*36,65,108,P.Stone,12);
    G.Rod(Ladle+Up*36,Ladle+Up*40,93,93,Flame,12);
}

void ForestMoonGate(FGeometry& G,const Night::Opening& Opening,const FPalette& P)
{
    const FVector Center=Position({Opening.x,Opening.z});
    const FVector Across=Opening.vertical?FVector(1,0,0):FVector(0,1,0);
    const FVector Normal=Up^Across;
    const float Span=Opening.w*50+42;
    // Two leaning trunks stand in the existing wall's shoulders. They only
    // reach across the passage above the three-metre seal.
    for (int Side : {-1,1})
    {
        const FVector Edge=Center+Across*(Side*Span);
        const FVector Knee=Edge+Across*(Side*12)+Up*171;
        const FVector Fork=Edge+Across*(Side*8)+Up*327;
        const FVector Bough=Edge-Across*(Side*94)+Up*434;
        G.Rod(Edge,Knee,38,30,0x423638,9);
        G.Rod(Knee,Fork,30,24,0x423638,9);
        G.Rod(Fork,Bough,24,17,0x423638,8);
        G.Rod(Bough,Center+Up*484+Normal*(Side*12),17,6,0x423638,7);
        for (int Cord=0; Cord<3; ++Cord)
        {
            FVector Last=Edge+Across*(Side*(82+Cord*24))+Normal*(Cord-1)*14+Up*6;
            for (int J=0; J<=10; ++J)
            {
                const float T=J/10.f,Angle=T*7.4f+Cord*2*PI/3;
                const FVector At=Edge+Across*(Side*(12*T+FMath::Cos(Angle)*(26-9*T)))+
                    Normal*(FMath::Sin(Angle)*(27-7*T))+Up*(12+309*T);
                G.Rod(Last,At,9-4*T,8-4*T,0x4a3e40,5);
                Last=At;
            }
        }
        LeafSpray(G,Fork+Across*(Side*46),112,83,0,Side*.8f);
        LeafSpray(G,Bough+Across*(Side*36),95,67,1,Side*.6f);
    }
    // The crescent is an open, carved profile with a beveled edge. Its top
    // horns show through the canopy from both approach directions.
    const FVector Moon=Center+Up*524;
    auto EdgeAt=[&](int I,bool Outer)
    {
        const float T=I/20.f,Angle=PI*(.83f+1.34f*T);
        const float Radius=73.f-(Outer?0.f:26.f*FMath::Sin(PI*T));
        return Moon+Across*(FMath::Cos(Angle)*Radius)+Up*(FMath::Sin(Angle)*Radius);
    };
    for(int I=0; I<20; ++I)
    {
        const FVector A=EdgeAt(I,true),B=EdgeAt(I+1,true),C=EdgeAt(I+1,false),D=EdgeAt(I,false);
        const FVector Face=Normal*7;
        FSection& Stone=G.Sections.FindOrAdd(P.Trim);
        Stone.Quad(D+Face,C+Face,B+Face,A+Face);
        Stone.Quad(A-Face,B-Face,C-Face,D-Face);
        Stone.Quad(A+Face,B+Face,B-Face,A-Face);
        Stone.Quad(D-Face,C-Face,C+Face,D+Face);
        G.Rod((A+D)*.5+Normal*8,(B+C)*.5+Normal*8,1.35f,1.35f,Jade,4);
    }
    G.Rod(Moon-Up*70,Moon-Up*100,6,3,P.Trim,6);
    G.Gem(Moon-Up*110,8,12,Jade);
}

void ForestSpring(FGeometry& G, const FPalette& P)
{
    const FVector Center = Position({22.15f, 6.9f}, .035f);
    const FVector Spout = Center + FVector(7, 96, 86);
    for (int I=0; I<32; ++I)
    {
        const float A=2*PI*I/32, B=2*PI*(I+1)/32;
        const FVector Edge=Center+FVector(-288*FMath::Sin(A),165*FMath::Cos(A),0);
        const FVector Next=Center+FVector(-288*FMath::Sin(B),165*FMath::Cos(B),0);
        G.Sections.FindOrAdd(0x426665).Face(Center,Edge,Next);
        G.Rod(Edge-Up*3,Next-Up*3,9 + 4*FMath::Cos(A),8,P.Dark,6);
        if (I%4==0) LeafSpray(G,Edge+Up*11,42,27,2,A);
    }
    const FVector Foot=Center+FVector(0,146,0), Fork=Foot+Up*131;
    G.Rod(Foot,Fork,23,16,0x423638,8);
    G.Rod(Fork,Spout,13,6,0x4a3e40,7);
    const FVector Splash=Center+FVector(7,89,2);
    G.Rod(Spout,Splash,1.2f,2.1f,Lit|0x88b9ac,6);
    for (int I=-2; I<=2; ++I)
    {
        const FVector Bud=Fork+FVector(I*30,8+I*4,39+(2-FMath::Abs(I))*12);
        G.Rod(Fork,Bud,8,2,0x4a3e40,6);
        G.Gem(Bud,4.5f,11,P.Trim);
    }
    for (int I=0; I<3; ++I) G.Halo(Splash+Up*.3,9+I*11,1.3,0x7baca2);
}

#include "VigilMeadow.inl"

void Landscape(FGeometry& G, const Night::Simulation& Game)
{
    const int Map = Game.adventure?0:Game.map;
    const auto& Arena = Night::arenas[Game.map];
    const FPalette& P = Themes[Map];
    FRandomStream Rand(401 + Map);
    G.Box(FVector(0, 0, -17), FVector(5200, 5200, 28), P.Dark);
    for (int X = -16; X < 16; ++X)
    {
        for (int Y = -11; Y <= 11; ++Y)
        {
            const FVector Center(X * 150 + 75, Y * 225 + (X % 2) * 90, -5);
            G.Box(Center, FVector(148, 223, 10), Rand.FRand() > .55 ? P.Edge : P.Floor);
            if (Rand.FRand() < .12)
                G.Rod(Center + FVector(72, 42, 5), Center + FVector(12, 8, 5), 1.8f, .1f, P.Dark, 4);
        }
    }
    if (Game.adventure) return; // CryptWalls is separate so the overhead view can cut it away.
    for (int I = 0; I < Arena.count; ++I) Structure(G, Map, Arena.walls[I], Rand);
    if (Map == 0) AbbeyWestFront(G,P);
    if (Map == 1) CinderfallCastingHouse(G,P);
    if (Map == 2)
    {
        ForestMoonGate(G,Arena.seals[0].holes[0],P);
        ForestSpring(G,P);
    }
    // Eroded masonry, clinker and leaf litter accumulate along the collision silhouettes.
    for (int I = 0; I < Arena.count; ++I)
    {
        const auto& W = Arena.walls[I];
        const FVector Base = Position({W.x,W.z});
        for (int J = 0; J < 8; ++J)
        {
            const int Side = J % 4;
            const FVector Out = Radial(Side * PI / 2);
            const float Half = (Side % 2 ? W.w : W.d) * 50;
            const float Span = (Side % 2 ? W.d : W.w) * 43;
            const FVector At = Base + Out * (Half + Rand.FRandRange(1,27)) + (Up ^ Out) * Rand.FRandRange(-Span,Span);
            if (Map == 2 && J % 2 == 0) LeafSpray(G, At + Up * 9, Rand.FRandRange(29,56), 32, 2, Rand.FRand() * PI);
            else
            {
                const float Size = Rand.FRandRange(6, 21);
                G.Rod(At, At + Up * Size * .65 + Out * 4, Size, Size * .52f, P.Stone, 5);
            }
        }
    }
    for (int Side = 0; Side < 4; ++Side)
    {
        const FVector Out = Radial(Side * PI / 2), Across = Up ^ Out;
        const float Parapet = Map == 2 ? 57.f : Map == 1 ? 105.f : 153.f;
        G.Box(Out * 2420 + Up * Parapet * .5, Side % 2 ? FVector(4940, 110, Parapet) : FVector(110, 4940, Parapet), P.Dark);
        for (int J = -5; J <= 5; ++J)
        {
            const float Setback = Map == 2 ? Rand.FRandRange(-20,400) : 0;
            const FVector Base = Out * (2490 + Setback) + Across * J * 465;
            const float H = Rand.FRandRange(550, 1180);
            if (Map == 2)
            {
                if (Rand.FRand() > .18f) Tree(G, Base, Rand.FRandRange(49,115), H, Rand);
                continue;
            }
            if (Map == 1 && (J + Side) % 3 != 0)
            {
                G.Rod(Base + Up * 90, Base + Up * 319, 51, 43, P.Stone);
                if (J != 5) G.Rod(Base + Up * 284, Base + Across * 465 + Up * 284, 25,25,P.Dark,12);
                continue;
            }
            if (Map == 0 && Side % 2 && J % 3 == 0)
            {
                G.Rod(Base, Base + Up * 220, 103, 94, P.Stone);
                continue;
            }
            G.Rod(Base, Base + Up * H, 143, 104, P.Dark, 8);
            for (int K = 1; K <= 3; ++K)
            {
                const FVector Band = Base + Up * H * (K * .242);
                G.Rod(Band, Band + Up * 20, 137, 137, P.Trim, 8);
            }
            if (Map == 0)
            {
                if ((J+Side)%3 == 0) G.Rod(Base + Up * H, Base + Up * (H + 294), 125, 0, P.Stone, 8);
                if (J == 5) continue;
                if (Side % 2 == 0 || J % 3 == 1) Arch(G,Base+Across*232.5,Across,Out,P);
            }
            else
            {
                G.Rod(Base + Up * H, Base + Up * (H + 58), 121, 127, P.Stone, 14);
                G.Rod(Base + Up * (H + 58), Base + Up * (H + 60), 103,103,Flame,14);
                G.Rod(Base + Up * 371, Base + Across * 465 + Up * 371, 43, 43, P.Stone);
                G.Rod(Base + Up * 307, Base + Across * 465 + Up * 307, 19, 19, P.Dark);
            }
        }
    }

}

uint32 SealColor(int Map)
{
    return Map==0 ? Frost : Map==1 ? Flame : Jade;
}

void Chest(FGeometry& G,uint32 Inner)
{
    // Construct the four sides around a true recess. The gilded mouth
    // now reveals the lining, floor and inner sigil as the lid rises.
    G.Box(FVector(0,0,7),FVector(98,194,14),0x281820);
    for(int K=0;K<4;++K)
    {
        const uint32 Wood=K%2?0x864728:0x70361e;
        for(int Side:{-1,1})
        {
            G.Box(FVector(Side*46,0,13+K*16),FVector(8,194,15),Wood);
            G.Box(FVector(0,Side*93,13+K*16),FVector(86,8,15),Wood);
        }
    }
    for(int Side:{-1,1})
    {
        G.Box(FVector(Side*46,0,69),FVector(8,196,6),Gold);
        G.Box(FVector(0,Side*94,69),FVector(85,8,6),Gold);
        for(int K:{-82,-61,61,82})
        {
            G.Box(FVector(Side*50,K,36),FVector(4,6,68),Gold);
            G.Rod(FVector(Side*52,K,16),FVector(Side*54,K,16),2,2,0x281820,6);
        }
    }
    for(int K:{-61,61})
    {
        G.Box(FVector(50,K,60),FVector(6,20,26),Gold);
        G.Rod(FVector(50,K-16,72),FVector(50,K+16,72),5,5,0x281820,10);
        for(int Side:{-1,1})
            G.Rod(FVector(50,K+Side*13-3,72),FVector(50,K+Side*13+3,72),6,6,Gold,10);
    }
    G.Box(FVector(-53,0,51),FVector(5,23,22),Gold);
    G.Rod(FVector(-57,-7,56),FVector(-57,7,56),3,3,0x281820,8);
    G.Halo(Up*15,30,1.8f,Inner);
    G.Gem(Up*21,10,9,Inner);
    G.Halo(Up*2,137,3,Gold);
}

void Lid(FGeometry& G)
{
    G.Box(FVector(-49, 0, 12), FVector(103, 198, 23), 0x844626);
    for (int K : {-83, 0, 83}) G.Box(FVector(-49, K, 13), FVector(108, 9, 27), Gold);
    G.Box(FVector(-103, 0, 0), FVector(7, 26, 34), Gold);
    G.Gem(FVector(-110,0,1),7,10,Star);
    for(int K:{-61,61})
    {
        G.Box(FVector(-11,K,2),FVector(26,13,5),Gold);
        G.Rod(FVector(1,K-8,0),FVector(1,K+8,0),5.5f,5.5f,Gold,10);
    }
    G.Box(FVector(-106,0,-12),FVector(4,8,18),0x281820);
    for (int Side : {-1, 1})
    {
        const FVector P(-49, Side * 41, 25);
        const FVector Dots[] = {{13,-9,0},{17,-5,0},{17,6,0},{13,10,0},{7,10,0},{0,0,0},{-6,0,0}};
        for (int K = 1; K < 7; ++K)
            G.Rod(P + Dots[K - 1], P + Dots[K], 2.8f, 2.8f, Star, 5);
        G.Gem(P - FVector(14, 0, 0), 4, 4, Star);
    }
}

void Portal(FGeometry& G, float Half,uint32 Rune)
{
    for (int Side : {-1, 1})
    {
        G.Box(FVector(0, Side * (Half - 11), 154), FVector(70, 22, 308), 0x302341);
        G.Box(FVector(0, Side * (Half - 11), 150), FVector(71, 5, 265), Rune);
        G.Rod(FVector(0, Side * Half, 295), FVector(0, 0, 351), 17, 17, Gold);
        G.Rod(FVector(0, Side * (Half - 20), 30), FVector(0, 0, 190), 3, 3, Rune);
    }
    for (float Y = -Half + 29; Y < Half - 25; Y += 32)
        G.Rod(FVector(0, Y, 0), FVector(0, Y, 302), 3.5f, 1, Rune, 5);
    G.Gem(Up * 187, 32, 71, Rune);
    for (int K = 0; K < 8; ++K)
    {
        const float Angle = K * PI / 4;
        G.Gem(FVector(0, 70 * FMath::Cos(Angle), 187 + 70 * FMath::Sin(Angle)), 6, 10, Star);
    }
}

// The binary contains a little-endian count pair, interleaved float32 vertices,
// uint32 triangle indices, then one rigid joint ID per source vertex.
struct FVertex
{
    float X, Y, Z, NX, NY, NZ, R, G, B;
};
static_assert(sizeof(FVertex) == 36);
const FVector Pivots[] = {
    {0, 0, 0}, {0, -12, 88}, {0, 12, 88}, {0, -25.5, 136.2}, {0, 25.5, 136.2}, {12, 0, 141}
};

struct FModel
{
    FGeometry Parts[7],CloseChest;
    FVector Joint[7];
    FVector Tip = FVector(-92.7, -50, 165.7);
    FVector Focus = FVector(-39.6, 50.4, 144.8);

    FModel()
    {
        for (int I = 0; I < 6; ++I) Joint[I] = Pivots[I];
        Joint[6]=Up*156;
    }

    // Keep each undead limb to one cloth/skin draw plus a luminous accent.
    // The four wizards retain finer cloth, hair and embroidery colours.
    static uint32 Palette(int Id, uint8 Bone, const FVertex& A, bool bNearField)
    {
        const bool Glow = FMath::Max3(A.R, A.G, A.B) > 1.02f;
        if (Id >= 4)
        {
            constexpr uint32 Skin[] = {0x85927d, 0x97716e, 0x758465};
            constexpr uint32 Coat[] = {0x42454a, 0x693232, 0x473c3d};
            constexpr uint32 Eyes[] = {Lit | 0xbaff40, Lit | 0xffb328, Lit | 0x7bff21};
            if (Glow) return Eyes[Id - 4];
            if (Bone == 1 || Bone == 2) return 0x3b343d;
            if (Bone == 3 || Bone == 4) return Skin[Id - 4];
            if (A.R > .53f) return 0xdac899;
            if (FMath::Max3(A.R, A.G, A.B) < .023f) return 0x191521;
            return A.G > .13f ? Skin[Id - 4] : Coat[Id - 4];
        }
        const FColor Srgb = FLinearColor(A.R, A.G, A.B).ToFColor(true);
        if (bNearField)
            return (Glow ? Lit : 0) | ((Srgb.R & 0xf8) << 16) | ((Srgb.G & 0xf8) << 8) | (Srgb.B & 0xf8) | 0x040404;
        return (Glow ? Lit : 0) | ((Srgb.R & 0xe0) << 16)
             | ((Srgb.G & 0xe0) << 8) | (Srgb.B & 0xe0) | 0x101010;
    }

    static void SetEyes(FSection& S,int Id)
    {
        // Sample the photographed eye centres on the actual head triangle.
        // Insert the cornea/iris into the existing skin buffer and material.
        const float Scans[][4]={{248.5f,270,45.5f,3.1f},{244.5f,266,49,2.7f},{236,259,45,3.6f}};
        const FColor Iris[]={FColor(156,245,29),FColor(255,159,30),FColor(117,245,36)};
        const float* Eye=Scans[Id-4];
        const int Original=S.Indices.Num();
        for (int Side=0;Side<2;++Side)
        {
            const FVector2D UV(Eye[Side]/512.,Eye[2]/1280.);
            for(int I=0;I<Original;I+=3)
            {
                const int A=S.Indices[I],B=S.Indices[I+1],C=S.Indices[I+2];
                const auto AB=S.UV[B]-S.UV[A],AC=S.UV[C]-S.UV[A],Q=UV-S.UV[A];
                const double Den=AB.X*AC.Y-AB.Y*AC.X;
                if (FMath::Abs(Den)<1.e-9) continue;
                const double U=(Q.X*AC.Y-Q.Y*AC.X)/Den,V=(AB.X*Q.Y-AB.Y*Q.X)/Den;
                if (U<0 || V<0 || U+V>1) continue;
                const FVector X=S.Points[B]-S.Points[A],Y=S.Points[C]-S.Points[A];
                const FVector N=((1-U-V)*S.Normals[A]+U*S.Normals[B]+V*S.Normals[C]).GetSafeNormal();
                const FVector At=S.Points[A]+U*X+V*Y;
                const FVector Right=(AC.Y*X-AB.Y*Y)*(Eye[3]/(512.*Den));
                const FVector Down=(AB.X*Y-AC.X*X)*(.71*Eye[3]/(1280.*Den));
                constexpr int Count=12;
                const int Start=S.Points.Num();
                const float Width[]={1.36f,.91f,.28f,.001f};
                const float Depth[]={.02f,.16f,.25f,.27f};
                for(int Ring=0;Ring<4;++Ring) for(int K=0;K<Count;++K)
                {
                    const double Angle=K*2.*PI/Count,Co=FMath::Cos(Angle),Si=FMath::Sin(Angle);
                    const FVector P=(Right*Co+Down*Si)*Width[Ring];
                    S.Points.Add(At+P+Depth[Ring]*N);
                    S.Normals.Add((N+P*.14).GetSafeNormal());
                    S.Colors.Add(Ring==0?FColor(37,35,31):Ring>=2?FColor(12,16,9):
                                 K==8?FColor(248,250,190):Iris[Id-4]);
                    S.UV.Add(FVector2D(.014,.006));
                }
                for(int Ring=0;Ring<3;++Ring)for(int K=0;K<Count;++K)
                {
                    const int A0=Start+Ring*Count+K,B0=Start+Ring*Count+(K+1)%Count;
                    const int C0=B0+Count,D0=A0+Count;
                    if ((((S.Points[B0]-S.Points[A0])^(S.Points[C0]-S.Points[A0]))|N)<0)
                        S.Indices.Append({A0,B0,C0,A0,C0,D0});
                    else S.Indices.Append({A0,C0,B0,A0,D0,C0});
                }
                break;
            }
        }
    }

    bool Load(const FString& FileName, int Id, bool bNearField, bool bVertexShader)
    {
        const FString Path = FPaths::ProjectContentDir() / TEXT("Data") / FileName;
        TArray<uint8> Bytes;
        if (!FFileHelper::LoadFileToArray(Bytes, *Path) || Bytes.Num() < 8) return false;
        uint32 Counts[2];
        FMemory::Memcpy(Counts, Bytes.GetData(), 8);
        const uint32 Num = Counts[0], N = Counts[1];
        const uint64 Size = 8ull + Num * 37ull + N * 4ull;
        const bool bUV = !bNearField && uint64(Bytes.Num()) == Size + Num * 8ull;
        const bool bHandUV = bNearField && uint64(Bytes.Num()) == Size + Num * 9ull;
        if (!Num || !N || N % 3 || (!bUV && !bHandUV && Size != uint64(Bytes.Num()))) return false;
        TArray<FVertex> Vertices;
        Vertices.SetNumUninitialized(Num);
        FMemory::Memcpy(Vertices.GetData(), Bytes.GetData() + 8, Num * sizeof(FVertex));
        const uint8* Indices = Bytes.GetData() + 8 + Num * sizeof(FVertex);
        const uint8* JointTags = Indices + N * 4;
        if (!bNearField && Id < 4)
        {
            FVector Sum = FVector::ZeroVector;
            int Count = 0;
            for (uint32 I = 0; I < Num; ++I)
            {
                const auto& V = Vertices[I];
                if (JointTags[I] != 4 || FMath::Max3(V.R,V.G,V.B) <= 1.02f) continue;
                Sum += FVector(-V.Z,V.X,V.Y);
                ++Count;
            }
            if (Count) Focus = Sum * (100./Count);
        }
        TArray<int32> Lookup;
        TArray<uint32> LastColor;
        Lookup.Init(-1, Num);
        LastColor.Init(0, Num);
        for (uint32 I = 0; I < N; I += 3)
        {
            uint32 Face[3];
            FMemory::Memcpy(Face, Indices + I * 4, sizeof(Face));
            if (Face[0] >= Num || Face[1] >= Num || Face[2] >= Num) return false;
            const uint8 Bone = JointTags[Face[0]];
            if (Bone >= 7 || (Bone==6 && (Id<4 || Id>6)) || (bNearField && Bone != 0) || JointTags[Face[1]] != Bone || JointTags[Face[2]] != Bone) return false;
            const auto& A = Vertices[Face[0]];
            const uint32 Glow = FMath::Max3(A.R,A.G,A.B) > 1.02f ? Lit : 0;
            const uint8* HandSlots=bHandUV ? JointTags + Num * 9ull : nullptr;
            const uint8 Finish=bHandUV ? HandSlots[Face[0]] : 0;
            if (Finish>7 || (bHandUV && (Finish!=HandSlots[Face[1]] || Finish!=HandSlots[Face[2]]))) return false;
            const uint32 Color = bHandUV ? (GripFinish | Finish) : bUV ? ActorAtlas | (uint32(Id) << 25) | 0xffffff | Glow
                   : bVertexShader ? VertexPaint | 0xffffff | Glow : Palette(Id, Bone, A, bNearField);
            FSection& S = Parts[Bone].Sections.FindOrAdd(Color);
            for (const uint32 Index : Face)
            {
                if (Lookup[Index] == -1 || LastColor[Index] != Color)
                {
                    const auto& V = Vertices[Index];
                    Lookup[Index] = S.Points.Add(FVector(-V.Z, V.X, V.Y) * 100 - Joint[Bone]);
                    S.Normals.Add(FVector(-V.NZ, V.NX, V.NY));
                    if (bUV || bHandUV)
                    {
                        float Pair[2];
                        FMemory::Memcpy(Pair, JointTags + Num + Index * 8, sizeof(Pair));
                        S.UV.Add(FVector2D(Pair[0], 1 - Pair[1]));
                    }
                    if (bUV || bHandUV || bVertexShader) S.Colors.Add(FLinearColor(V.R,V.G,V.B).ToFColor(false));
                    LastColor[Index] = Color;
                }
                S.Indices.Add(Lookup[Index]);
            }
        }
        if (bUV && Id>=4)
        {
            const uint32 Key=ActorAtlas|(uint32(Id)<<25)|0xffffff;
            auto& Skull=Parts[6].Sections.Num()?Parts[6]:Parts[0];
            if(auto* Head=Skull.Sections.Find(Key)) SetEyes(*Head,Id);
        }
        if ((bUV && Id < 7) || bHandUV)
            for (FGeometry& Part : Parts)
                for (auto& Entry : Part.Sections) Entry.Value.PortraitTangents();
        if(Parts[6].Sections.Num())
        {
            // Near figures articulate the head. For the crowd, combine its
            // original indexed surface with the rib cage into one draw.
            CloseChest=Parts[0];
            for (const auto& Entry : Parts[6].Sections)
                Parts[0].Sections.FindOrAdd(Entry.Key).AppendTranslated(Entry.Value,Joint[6]-Joint[0]);
        }
        return true;
    }
};

struct FFigure
{
    int Model = -1;
    FMesh* Body = nullptr;
    FMesh* Limbs[7] = {};
    bool bHeadArticulated=false,bFirstHeading=true;
    int32 BodySections=0,ChestSections=0;
    float Attitude=0,Drag=.3f,Guard=1,Cadence=1,GazePeriod=4;
    float PoseClock=0,LastHeading=0,TurnLead=0;
    FMesh* Aura = nullptr;
    float Stride = 0;
    float Moving = 0;
    float PreviewFall = 0;
};

// Angles are relative to the baked shoulders. Wind and Reach specify the
// ends of a continuous gesture, while the middle of a sweep can trace an arc.
struct FCastForm
{
    FRotator WandWind, WandReach, FocusWind, FocusReach;
    float WindTwist, ReachTwist, Arc;
};

FCastForm FormFor(Night::Kind Kind)
{
    switch (Kind)
    {
    case Night::ward: case Night::sanctuary:
        return {{-24,-42,24},{-63,24,-17},{-34,32,-26},{-65,-20,18},-5,4,13};
    case Night::heal: case Night::haste:
        return {{-37,-12,15},{-69,36,32},{-29,16,-18},{-68,-37,-30},-4,2,12};
    case Night::meteor: case Night::storm:
        return {{-86,-15,34},{-22,4,-28},{-69,18,-31},{-40,-24,13},-15,13,23};
    case Night::curse: case Night::vortex: case Night::freeze:
        return {{-54,-61,26},{-29,31,-35},{-39,25,-29},{-47,-18,10},-18,13,31};
    case Night::cone: case Night::nova: case Night::repel:
        return {{-27,-66,-12},{-31,48,19},{-28,37,17},{-42,-41,-19},-20,18,16};
    case Night::sentry: case Night::drain:
        return {{-46,21,37},{-34,-22,-11},{-51,-24,-18},{-21,35,15},13,-10,18};
    case Night::chain: case Night::pierce:
        return {{-45,-39,12},{-26,14,-15},{-24,17,-16},{-48,-14,19},-16,13,15};
    default:
        return {{-33,-31,16},{-22,10,-7},{-18,14,-13},{-36,-15,10},-12,11,9};
    }
}

struct FCastPose
{
    int Stage = 0;
    float Phase = 0, Wind = 0, Reach = 0, Circle = 0, Tail = 0;
    Night::Kind Kind = Night::bolt;
};

float Ease(float X)
{
    X = FMath::Clamp(X, 0.f, 1.f);
    return X * X * (3 - 2 * X);
}

FCastPose Gesture(const Night::Simulation& Game, int Caster)
{
    FCastPose P;
    const auto& A = Game.party[Caster];
    if (Caster<Game.localPlayers)
    {
        const auto& Player=Game.player(Caster);
        P.Stage = Player.castStage(); P.Phase = Player.castPhase();
        P.Kind = Game.spell(Player.gestureSlot,Caster).kind;
    }
    else if (A.casting > 0)
    {
        P.Stage = 2; P.Phase = 1 - FMath::Clamp(A.casting / .36f, 0.f, 1.f);
    }
    else if (A.attack > 0 && A.attack < .24f && Game.living)
    {
        P.Stage = 1; P.Phase = 1 - A.attack / .24f;
    }
    if (P.Stage == 1)
    {
        const float Snap = Ease((P.Phase - .80f) / .20f);
        P.Wind = Ease(P.Phase / .58f) * (1 - Snap);
        P.Reach = Snap;
        P.Circle = FMath::Sin(PI * P.Phase) * Ease(P.Phase * 5);
    }
    else if (P.Stage == 2)
    {
        P.Reach = 1 - Ease(P.Phase);
        P.Tail = FMath::Sin(PI * P.Phase) * (1 - P.Phase);
    }
    return P;
}

struct FSeal
{
    int Row, Hole;
    FMesh* Mesh;
    bool Closed;
    uint32 Rune;
};

enum class EShape : uint8 { Beam, Ring, Shard };
struct FEffect
{
    FMesh* Mesh;
    EShape Shape;
    FVector Origin, Velocity;
    float Time, Life, Radius;
};

#include "VigilDragonRig.inl"
#include "VigilDungeonRig.inl"

struct FSceneState
{
    TWeakObjectPtr<AActor> Owner;
    UMaterialInterface* Surface = nullptr;
    UMaterialInterface* LitSurface = nullptr;
    UMaterialInterface* ActorPaint = nullptr;
    UMaterialInterface* Backdrop = nullptr;
    UMaterialInterface* Leaves = nullptr;
    TMap<FString, TWeakObjectPtr<UTexture2D>> Art;
    int Map = 0;
    bool bMeadow = false;
    FMesh* DungeonVault = nullptr;
    FMesh* DungeonWalls = nullptr;
    FMesh* DungeonCutaway = nullptr;
    UTextRenderComponent* MeadowTitles[3] = {};
    UTextRenderComponent* MeadowLessons[3] = {};
    TMap<uint32, TWeakObjectPtr<UMaterialInstanceDynamic>> Materials;
    FModel Models[9],RiderModel[2];
    FFigure ParkedFigure[2];
    bool bHasRider[2]={},bSaddlePose[2]={};
    float RiderBaseCM[2]={66,66};
    TWeakObjectPtr<UTexture2D> DragonAtlas;
    FFigure Figures[4 + Night::MaxDead];
    struct FPlayerHands
    {
        FMesh* Mesh[2] = {};
        bool Detailed[2] = {};
        UPointLightComponent* FocusLight = nullptr;
        float Kick = 0;
        FVector WandTip = FVector::ZeroVector, Focus = FVector::ZeroVector;
    } HandRig[2];
    UDirectionalLightComponent* HandFill = nullptr;
    TWeakObjectPtr<APlayerController> Viewers[2];
    FMesh* HiddenBody[2] = {};
    bool HasSplitViews() const { return Viewers[1].IsValid(); }
    static void SetHiddenFor(APlayerController* Viewer,UPrimitiveComponent* Primitive,bool Hidden)
    {
        if (!Viewer || !Primitive) return;
        TWeakObjectPtr<UPrimitiveComponent> Key(Primitive);
        if (Hidden) Viewer->HiddenPrimitiveComponents.AddUnique(Key);
        else Viewer->HiddenPrimitiveComponents.Remove(Key);
    }
    void FilterFigure(const FFigure& Figure,int Seat,bool Hide)
    {
        SetHiddenFor(Viewers[Seat].Get(),Figure.Body,Hide);
        SetHiddenFor(Viewers[Seat].Get(),Figure.Aura,Hide);
        for(auto* Limb:Figure.Limbs) SetHiddenFor(Viewers[Seat].Get(),Limb,Hide);
        HiddenBody[Seat]=Hide?Figure.Body:nullptr;
    }
    FVector2D CastUV[2]={{.545,.50},{.545,.50}};
    FVector2D FocusUV[2]={{.25,.61},{.25,.61}};
    struct FCastDisplay
    {
        FMesh* Motes[7] = {};
        FMesh* Ring = nullptr;
        UPointLightComponent* Lamp = nullptr;
        int LastStage = 0;
        float GatherSeconds = .3f;
    } Casting[2];
    bool bFirstPerson = false;
    bool bHandArt = false;
    bool bSpellPreview = false;
    FMesh* LidMesh = nullptr;
    FMesh* Tokens[3] = {};
    FMesh* Zones[12] = {};
    UPointLightComponent* Lamps[3] = {};
    UPointLightComponent* Flash = nullptr;
    TArray<FSeal> Seals;
    float OpenTime=0,LidOpen=0,FlashTime=0;
    FGeometry BeamShape, RingShape, ShardShape;
    TArray<FEffect> Effects;
    TArray<FMesh*> Spare[3];

    template<class T>
    T* Component()
    {
        AActor* Host = Owner.Get();
        T* C = NewObject<T>(Host);
        C->SetMobility(EComponentMobility::Movable);
        C->SetupAttachment(Host->GetRootComponent());
        C->RegisterComponent();
        return C;
    }

    UMaterialInterface* Paint(uint32 Color)
    {
        auto& Cached = Materials.FindOrAdd(Color);
        if (Cached.IsValid()) return Cached.Get();
        const bool bSky = (Color & SkyPlate) != 0;
        const bool bLeaves = (Color & Foliage) != 0;
        auto* Parent = bSky && Backdrop ? Backdrop : bLeaves && Leaves ? Leaves : LitSurface ? LitSurface : Surface;
        UTexture2D* PackedActor = nullptr;
        const FPalette& P = Themes[Map];
        static const TCHAR* Names[] = {TEXT("abbey"), TEXT("forge"), TEXT("forest")};
        const FString Theme(Names[Map]);
        FString ImageName;
        float Relief = 0, Roughness = .81f, Metal = 0;
        FLinearColor Coloration = Tint(Color & 0xffffff);
        if ((Color & ~7u)==GripFinish)
        {
            static constexpr float FinishRoughness[]={.68f,.60f,.36f,.33f,.94f,.72f,.55f,.24f};
            const uint32 Finish=Color & 7u;
            Coloration=FLinearColor::White;
            Roughness=FinishRoughness[Finish];
            Metal=Finish==3 ? .64f : 0.f;
            if(Finish==1 || Finish==2){ ImageName=TEXT("grasp_skin"); Relief=Finish==1 ? .43f : 0.f; }
        }
        else if (Color & VertexPaint)
        {
            Coloration = FLinearColor::White;
            Roughness = .64f;
        }
        else if (Color & ActorAtlas)
        {
            const uint32 Id = (Color & ActorSlotMask) >> 25;
            ImageName = Id == AsterSlot ? FString(TEXT("aster")) : FString::Printf(TEXT("actor%u"), Id);
            if (ActorPaint)
            {
                PackedActor = Texture(ImageName + TEXT("_surface"));
                if (PackedActor) Parent = ActorPaint;
            }
            // Rough skin catches broad highlights as it turns. No metallic
            // response on flesh, and the wizards retain their matte cloth.
            Roughness=IsUndeadAtlas(Color) ? (Id==5?.56f:.63f) : .78f;
            Relief = IsUndeadAtlas(Color) ? .76f : .67f;
            Coloration = FLinearColor::White;
        }
        else if (bSky)
        {
            ImageName = bMeadow ? TEXT("meadow_horizon") : Theme + TEXT("_horizon");
            Coloration = bMeadow ? FLinearColor::White : FLinearColor(.77f,.81f,.86f);
        }
        else if (bLeaves)
        {
            ImageName = Color==WoodlandCrown[0] ? TEXT("woodland_crown_01") : Color==WoodlandCrown[1] ? TEXT("woodland_crown_02")
                     : Color==MeadowFlowers ? TEXT("meadow_flora") : TEXT("foliage");
            Coloration = (Color==WoodlandCrown[0]||Color==WoodlandCrown[1]) ? FLinearColor(.92f,.95f,.78f) : Color==MeadowFlowers ? FLinearColor(.94f,.98f,.87f) : FLinearColor(.68f,.78f,.71f);
        }
        else if (Color==WoodlandBark[0] || Color==WoodlandBark[1]){
            ImageName = Color==WoodlandBark[0] ? TEXT("woodland_bark_01") : TEXT("woodland_bark_02");
            Coloration=FLinearColor(.90f,.87f,.75f);Roughness=.89f;
        }
        else if (bMeadow && (Color==MeadowTurf || Color==MeadowTrail || Color==MeadowStone ||
                                   Color==MeadowBoard || Color==MeadowBark || Color==MeadowVault || Color==MeadowLimestone))
        {
            ImageName = Color==MeadowTurf ? TEXT("meadow_turf") : Color==MeadowTrail ? TEXT("meadow_trail")
                      : (Color==MeadowStone || Color==MeadowVault) ? TEXT("forest_schist") : Color==MeadowLimestone ? TEXT("carved_stone") : Color==MeadowBoard ? TEXT("meadow_sign") : TEXT("elder_bark");
            Relief = (Color==MeadowStone || Color==MeadowVault || Color==MeadowLimestone) ? .62f : Color==MeadowTurf ? .49f : Color==MeadowBark ? .59f : 0.f;
            Coloration = Color==MeadowVault ? FLinearColor(.22f,.25f,.27f) : Color==MeadowStone ? FLinearColor(.88f,.85f,.76f) : FLinearColor::White;
            Roughness = Color==MeadowBoard ? .62f : .86f;
        }
        else if (Color == P.Floor || Color == P.Edge)
        {
            ImageName = Theme + TEXT("_floor");
            Coloration = Color == P.Floor ? FLinearColor(.86f,.85f,.84f) : FLinearColor(.80f,.81f,.79f);
            Relief = .74f;
        }
        else if (Color == P.Stone || Color == P.Dark || Color == P.Trim || Color == 0x423638 || Color == 0x4a3e40)
        {
            const bool bBark = Color == 0x423638 || Color == 0x4a3e40;
            ImageName = bBark ? TEXT("tree_bark") : Map == 1 ? TEXT("rusty_iron")
                          : Color == P.Dark ? TEXT("stone_wall") : TEXT("carved_stone");
            Coloration = Color == P.Dark ? FLinearColor(.48f,.50f,.54f) : FLinearColor(.86f,.86f,.86f);
            if (Map == 1 && !bBark) { Metal = .48f; Roughness = .6f; }
            Relief = .65f;
        }
        else if (Color == MeadowWater) { Metal = .24f; Roughness = .19f; }
        else if (Color == MirrorSilver) { Metal = .86f; Roughness = .17f; }
        else if (Color == Gold) { Metal = .59f; Roughness = .43f; }
        UTexture2D* Albedo=ImageName.IsEmpty()?nullptr:Texture(ImageName);
        if (!Albedo && (Color & ActorAtlas) && ((Color & ActorSlotMask) >> 25) == AsterSlot)
        {
            Albedo = FImageUtils::ImportFileAsTexture2D(FPaths::ProjectContentDir() / TEXT("Data/aster.jpg"));
            Art.Add(ImageName, Albedo);
        }
        if(Color==CentaurSkin)
        {
            Albedo=Texture(TEXT("centaur"));
            if(!Albedo) Albedo=FImageUtils::ImportFileAsTexture2D(FPaths::ProjectContentDir()/TEXT("Data/centaur.jpg"));
            Roughness=.73f;
        }
        if (Color==DragonSkin)
        {
            if(!DragonAtlas.IsValid()) DragonAtlas=Texture(TEXT("dragon"));
            if(!DragonAtlas.IsValid()) DragonAtlas=FImageUtils::ImportFileAsTexture2D(FPaths::ProjectContentDir()/TEXT("Data/dragon.jpg"));
            Albedo=DragonAtlas.Get();
            if (ActorPaint)
            {
                PackedActor = Texture(TEXT("dragon_surface"));
                if (PackedActor)
                {
                    Parent = ActorPaint;
                    Relief = 1.f;
                }
            }
            Roughness=Map==1?.61f:.74f;
        }
        auto* Material = UMaterialInstanceDynamic::Create(Parent, Owner.Get());
        if (Albedo) Material->SetTextureParameterValue(TEXT("BaseMap"), Albedo);
        if (PackedActor)
        {
            Material->SetTextureParameterValue(TEXT("ActorSurface"), PackedActor);
            Material->SetScalarParameterValue(TEXT("NormalAmount"), Relief);
        }
        else if (Relief > 0)
            if (auto* Normal = Texture(ImageName + TEXT("_normal")))
            {
                Material->SetTextureParameterValue(TEXT("NormalMap"), Normal);
                Material->SetScalarParameterValue(TEXT("NormalAmount"), Relief);
            }
        const FLinearColor Fallback=Color==DragonSkin ? FLinearColor(.37f,.39f,.34f) : Tint(Color);
        Material->SetVectorParameterValue(TEXT("Color"),LitSurface && (Albedo || ImageName.IsEmpty()) ? Coloration : Fallback);
        if (!PackedActor) Material->SetScalarParameterValue(TEXT("Roughness"), Roughness);
        Material->SetScalarParameterValue(TEXT("Metallic"), Metal);
        Material->SetScalarParameterValue(TEXT("Glow"), Color & Lit ? 2.2f : IsUndeadAtlas(Color) ? .11f : 0);
        Cached = Material;
        return Material;
    }

    UTexture2D* Texture(const FString& Name)
    {
        if (const auto* Found = Art.Find(Name)) if (Found->IsValid()) return Found->Get();
        const FString Path = TEXT("/Game/NightwardMaterials/T_") + Name + TEXT(".T_") + Name;
        auto* T = LoadObject<UTexture2D>(nullptr, *Path, nullptr, LOAD_NoWarn | LOAD_Quiet);
        Art.Add(Name,T);
        return T;
    }

    void Fill(FMesh* Mesh, const FGeometry& G, bool bAster = false, int Index=0)
    {
        for (const auto& Entry : G.Sections)
        {
            const FSection& S = Entry.Value;
            Mesh->CreateMeshSection(Index, S.Points, S.Indices, S.Normals, S.UV, S.Colors, S.Tangents, false);
            Mesh->SetMaterial(Index++, Paint(FigureSurface(Entry.Key, bAster)));
        }
    }

    FMesh* MeshAt(const FGeometry& G, FVector P, bool Shadow = false, USceneComponent* Parent = nullptr, bool bAster = false)
    {
        // Register after section construction so the renderer sees a single
        // complete proxy, even on the first frame of a new wave.
        AActor* Host = Owner.Get();
        FMesh* Mesh = NewObject<FMesh>(Host);
        Mesh->SetMobility(EComponentMobility::Movable);
        Mesh->SetupAttachment(Parent ? Parent : Host->GetRootComponent());
        Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Mesh->SetGenerateOverlapEvents(false);
        Mesh->SetCastShadow(Shadow);
        Mesh->SetRelativeLocation(P);
        Fill(Mesh, G, bAster);
        Mesh->RegisterComponent();
        return Mesh;
    }

#include "VigilRamparts.inl"

    UPointLightComponent* Light(FVector P, uint32 Color, float Strength, float Range)
    {
        auto* Lamp = Component<UPointLightComponent>();
        Lamp->SetCastShadows(false);
        Lamp->SetLightColor(Tint(Color & 0xffffff), true);
        Lamp->SetAttenuationRadius(Range);
        Lamp->SetIntensity(Strength);
        Lamp->SetWorldLocation(P);
        return Lamp;
    }

    void Environment(const Night::Simulation& Game)
    {
        const FPalette& P = Themes[Map];
        for (int I = 0; I < 2; ++I)
        {
            auto* Sun = Component<UDirectionalLightComponent>();
            Sun->SetWorldRotation(I ? FRotator(-24, 153, 0) : FRotator(-51, -39, 0));
            Sun->SetLightColor(Tint(bMeadow ? (I?0xc2d9ed:0xffdaa0) : I ? 0x9eafff : P.Moon), true);
            Sun->SetIntensity(bMeadow ? (I?.86f:6.f) : I ? 1.15f : 5.6f);
            Sun->SetCastShadows(!I);
        }
        auto* Fog = Component<UExponentialHeightFogComponent>();
        Fog->SetFogInscatteringColor(Tint(bMeadow?0xd5cbb3:P.Fog));
        Fog->SetFogHeightFalloff(.22f);
        Fog->SetFogDensity(bMeadow?.010f:Game.map == 2 ? .035f : .026f);
        Fog->SetStartDistance(430);
        Fog->SetFogMaxOpacity(.74f);
        Fog->SetFogCutoffDistance(13500);
        FGeometry Sky;
        FRandomStream Random(701);
        static const TCHAR* HorizonNames[] = {TEXT("abbey_horizon"),TEXT("forge_horizon"),TEXT("forest_horizon")};
        const bool HasPanorama = (bMeadow || !Game.adventure) && Backdrop && Texture(bMeadow?TEXT("meadow_horizon"):HorizonNames[Map]);
        if (HasPanorama)
        {
            FSection& Plate = Sky.Sections.FindOrAdd(SkyPlate | 0xffffff);
            auto Dome = [](float Azimuth, float Altitude)
            {
                return (Radial(Azimuth) * FMath::Cos(Altitude) + Up * FMath::Sin(Altitude)) * 21500 + Up * 155;
            };
            auto U = [](float Angle)
            {
                const float HalfTurn = FMath::Fmod(Angle / PI + 2.5f, 2.f);
                return FMath::Clamp(HalfTurn <= 1 ? HalfTurn : 2 - HalfTurn, .001f, .999f);
            };
            auto V = [this](float Elevation) { return FMath::Clamp(bMeadow?.593f-Elevation*.98f:.72f-Elevation/1.13f,.001f,.999f); };
            for (int I = 0; I < 80; ++I) for (int J = 0; J < 32; ++J)
            {
                const float A = 2 * PI * I / 80, B = 2 * PI * (I+1) / 80;
                const float Lo = -.5f*PI + .001f + (PI-.002f)*J/32;
                const float Hi = -.5f*PI + .001f + (PI-.002f)*(J+1)/32;
                Plate.ImageQuad(Dome(A,Hi),Dome(B,Hi),Dome(B,Lo),Dome(A,Lo),FVector2D(U(A),V(Hi)),FVector2D(U(B),V(Lo)));
            }
        }
        else if(!Game.adventure)
        {
        const FVector Moon(5900, -1230, 1870);
        Sky.Rod(Moon, Moon + Moon.GetSafeNormal() * 15, 417, 417, P.Moon | Lit, 48);
        if (Game.map == 1)
            Sky.Rod(Moon - FVector(38, -72, -48), Moon - FVector(34, -72, -48), 370, 370, 0x281b30, 48);
        for (int I = 0; I < 380; ++I)
        {
            const FVector StarPos = Radial(Random.FRandRange(0, 2 * PI)) * 6500 + Up * Random.FRandRange(880, 5600);
            Sky.Gem(StarPos, Random.FRandRange(2, 7), 9, P.Moon | Lit);
        }
        }
        MeshAt(Sky, FVector::ZeroVector);
        if (HasPanorama)
        {
            auto* Skylight = Component<USkyLightComponent>();
            Skylight->SetCastShadows(false);
            Skylight->SkyDistanceThreshold = 15000;
            Skylight->SetIntensity(.83f);
            Skylight->RecaptureSky();
        }
        FGeometry Ground;
        if(bMeadow){
            MeadowLandscape(Ground);
            for(int Species=0;Species<2;++Species){
                const FString File=FPaths::ProjectContentDir()/TEXT("Data")/
                    FString::Printf(TEXT("woodland-tree-%02d.bin"),Species+1);
                TArray<uint8> Bytes;FWoodlandTree Tree;
                if(FFileHelper::LoadFileToArray(Bytes,*File) && Tree.Read(Bytes))
                    MeadowWoodland(Ground,Species,Tree);
            }
        }
        else Landscape(Ground, Game);
        MeshAt(Ground, FVector::ZeroVector, true);
        if(!Game.adventure) BuildEntrances(Game);
        if(Game.adventure && !bMeadow){
            const auto& Layout=Night::arenas[Game.map]; // Permanent walls only. Seals open separately.
            FGeometry Vault,Walls;
            CryptVault(Vault,Layout,P);
            CryptWalls(Walls,Layout,false);
            DungeonVault=MeshAt(Vault,FVector::ZeroVector);
            DungeonWalls=MeshAt(Walls,FVector::ZeroVector,true);
            if(Game.localPlayers==2){
                FGeometry LowWalls;
                CryptWalls(LowWalls,Layout,true);
                DungeonCutaway=MeshAt(LowWalls,FVector::ZeroVector,true);
                DungeonCutaway->SetVisibility(false);
            }
            for(int I=0;I<5;I++){
                const auto& Room=Game.arena().regions[I];
                Light(Position({Room.x,Room.z},3.15f),I==4?Violet:I%2?Frost:Star,2000,750);
            }
        }
        if(!bMeadow) for (int Side : {-1, 1})
            Light(FVector(-180, Side * 677, 236), P.Light, 1900, 630);
        if(bMeadow) Light(Position(Night::meadowEntrance,1.9f),Star,720,445);
        Flash = Light(FVector::ZeroVector, Frost, 0, 530);
    }

    void MeadowSignText(int Index,const FString& Title,const FString& Lesson)
    {
        if(!bMeadow || Index<0 || Index>=3)return;
        const FVector At=Position(Night::meadowSigns[Index]);
        auto Letter=[&](UTextRenderComponent*& Text,const FString& Value,float Height,float Size,FColor Ink)
        {
            if(!Text){
                Text=Component<UTextRenderComponent>();
                Text->SetHorizontalAlignment(EHTA_Center);
                Text->SetVerticalAlignment(EVRTA_TextCenter);
                Text->SetTextRenderColor(Ink);
                Text->SetCastShadow(false);
                Text->SetWorldRotation(FRotator(0,180,0));
                Text->SetWorldLocation(At+FVector(-14.5,0,Height));
            }
            Text->SetWorldSize(Size);
            Text->SetXScale(1);
            Text->K2_SetText(FText::FromString(Value));
            const double Width=Text->GetTextLocalSize().Y;
            if(Width>257.)Text->SetXScale(257./Width);
        };
        Letter(MeadowTitles[Index],Title,185.f,26.f,FColor(246,207,123));
        Letter(MeadowLessons[Index],Lesson,141.f,18.5f,FColor(252,244,220));
    }

    void Landmarks(const Night::Simulation& Game)
    {
        const auto& Arena = Game.arena();
        if(!bMeadow)
        {
            FGeometry ChestBase, Top;
            Chest(ChestBase,SealColor(Map));
            Lid(Top);
            const FVector At = Position(Arena.chest);
            MeshAt(ChestBase, At, true);
            LidMesh = MeshAt(Top, At + FVector(49, 0, 73), true);
            const uint32 Colors[] = {Star, Jade, Violet};
            const Night::V Spots[] = {Arena.chest, Arena.altar, Arena.relic};
            for (int I = 0; I < 3; ++I)
            {
                const FVector P = Position(Spots[I]);
                if (I)
                {
                    FGeometry Plinth;
                    Plinth.Rod(Up * 2, Up * 24, 105, 84, 0x302741, 8);
                    Plinth.Rod(Up * 24, Up * 89, 63, 45, 0x566279, 8);
                    Plinth.Rod(Up * 89, Up * 101, 50, 68, Gold, 8);
                    Plinth.Halo(Up * 3, 145, 4, Colors[I]);
                    for (int K = 0; K < 6; ++K) Plinth.Gem(Radial(K * PI / 3) * 79 + Up * 45, 8, 37, Colors[I]);
                    MeshAt(Plinth, P, true);
                }
                FGeometry Marker;
                Marker.Gem(FVector::ZeroVector, 20, 34, Colors[I]);
                Marker.Halo(FVector::ZeroVector, 43, 2, Colors[I]);
                Tokens[I] = MeshAt(Marker, P + Up * 175);
                Lamps[I] = Light(P + Up * (I?145:87),I?Colors[I]:SealColor(Map),I?1250:770,490);
            }
        }
        for (int I = 0; I < Arena.roomCount; ++I)
        {
            const auto& Gate = Arena.seals[I];
            for (int J = 0; J < Gate.count; ++J)
            {
                const auto& Gap = Gate.holes[J];
                const Night::V Center{Gap.x, Gap.z};
                // The original sanctuaries retain their carved frames even
                // when the living guardian and its nest move to another room.
                const bool Guarded=!Game.adventure && (I==1 || Gap.from==1);
                const uint32 Rune=Guarded?DragonColors[Map]:SealColor(Map);
                if(Guarded){
                    FGeometry Frame;GuardianGate(Frame,Gap.w*50,Map);
                    auto* Arch=MeshAt(Frame,Position(Center),true);
                    if(Gap.vertical)Arch->SetWorldRotation(FRotator(0,90,0));
                }
                FGeometry Opening;
                if(bMeadow) MeadowGate(Opening,Gap.w*50);
                else Portal(Opening, Gap.w * 50,Rune);
                auto* Mesh = MeshAt(Opening, Position(Center));
                if (Gap.vertical) Mesh->SetWorldRotation(FRotator(0, 90, 0));
                Seals.Add(FSeal{I,J,Mesh,Game.sealed(I,J),Rune});
            }
        }
    }

    void SelectFigure(FFigure& F,const FModel& Asset,int Model,int Index)
    {
        if (F.Model != Model)
        {
            for (int I = 0; I < 7; ++I)
            {
                const auto& Part = Asset.Parts[I];
                if (!F.Limbs[I] && (I == 0 || Part.Sections.Num()))
                    F.Limbs[I] = MeshAt(Part, Asset.Joint[I], true, F.Body);
                else if (F.Limbs[I])
                {
                    F.Limbs[I]->ClearAllMeshSections();
                    Fill(F.Limbs[I], Part);
                    if (I) F.Limbs[I]->SetRelativeLocation(Asset.Joint[I]);
                }
                if (!I) F.Body = F.Limbs[I];
            }
            if (!F.Aura) F.Aura = MeshAt(RingShape, Up * 6, false, F.Body);
            F.Model = Model;
            F.BodySections=Asset.Parts[0].Sections.Num();
            F.ChestSections=Asset.CloseChest.Sections.Num();
            if(F.ChestSections){
                Fill(F.Body,Asset.CloseChest,false,F.BodySections);
                for(int J=0;J<F.ChestSections;++J)F.Body->SetMeshSectionVisible(F.BodySections+J,false);
            }
            if(F.Limbs[6])F.Limbs[6]->SetVisibility(false);
            F.bHeadArticulated=false;F.bFirstHeading=true;F.TurnLead=0;
            FRandomStream Temper(8514+Index*3717+Model*13);
            F.Attitude=Temper.FRandRange(-1,1);
            F.Drag=Temper.FRandRange(.16,.78);F.Guard=Temper.FRand()>.5f?1.f:-1.f;
            F.Cadence=Temper.FRandRange(.93,1.07);F.GazePeriod=Temper.FRandRange(2.7,5.8);
            F.Stride=Index*1.781f;F.PoseClock=F.Stride;
            F.Body->SetWorldScale3D(FVector(Model==8?1.25:Model == 6 ? 1.48 : Model == 5 ? .92 : 1.));
        }
    }

    void Pose(const Night::Simulation& Game, int Index, float Dt)
    {
        FFigure& F = Figures[Index];
        const bool Enemy = Index >= 4;
        const auto& Actor = Enemy ? Game.dead[Index-4] : Game.party[Index];
        const int Model = Actor.type + (Enemy ? 4 : 0);
        if (Enemy && Actor.hp <= 0)
        {
            if (!F.Body || !F.Body->IsVisible())return;
            // Only the preview keeps defeated bodies. Its five fixed slots
            // are never recycled for another wave while the spell plays.
            if (bSpellPreview && F.PreviewFall<.84f)
            {
                F.PreviewFall+=Dt;
                const float Drop=Ease(F.PreviewFall/.44f);
                const float Fade=Ease((F.PreviewFall-.56f)/.28f);
                const float Yaw=FMath::RadiansToDegrees(FMath::Atan2(-Actor.dir.x,Actor.dir.z));
                const float Tilt=Index%2?1.f:-1.f;
                F.Aura->SetVisibility(false);
                F.Body->SetWorldLocationAndRotation(Position(Actor.p,.22f*Drop-.66f*Fade),
                    FRotator(-87*Drop,Yaw+Tilt*16*Drop,Tilt*12*Drop));
                for(int Arm=3;Arm<=4;++Arm)if(F.Limbs[Arm])
                    F.Limbs[Arm]->SetRelativeRotation(FRotator(-35+Drop*43,0,(Arm==3?1:-1)*Drop*37));
            }
            else F.Body->SetVisibility(false,true);
            return;
        }
        F.PreviewFall=0;
        const bool Mounted=!Enemy && Index<Game.localPlayers && Game.mounted(Index);
        const bool Fitted=Mounted&&bHasRider[Index];
        if(Index<Game.localPlayers&&Fitted!=bSaddlePose[Index])
        {
            if(F.Body)F.Body->SetVisibility(false,true);
            if(HiddenBody[Index])FilterFigure(F,Index,false);
            Swap(F,ParkedFigure[Index]);
            bSaddlePose[Index]=Fitted;
        }
        SelectFigure(F,Fitted?RiderModel[Index]:Models[Model],Model,Index);
        if(Index<Game.localPlayers && HasSplitViews() && bFirstPerson && HiddenBody[Index]!=F.Body)
            FilterFigure(F,Index,true);
        if (Index == 0 && bFirstPerson && !HasSplitViews())
        {
            if (F.Body->IsVisible()) F.Body->SetVisibility(false, true);
            return;
        }
        const bool Revealed=!F.Body->IsVisible();
        if (Revealed) F.Body->SetVisibility(true, true);
        if(F.ChestSections){
            const auto Gap=Actor.p-Game.party[0].p;
            const bool Near=Gap.dot(Gap)<(F.bHeadArticulated?104.f:64.f);
            if(Revealed || Near!=F.bHeadArticulated){
                for(int J=0;J<F.BodySections;++J)F.Body->SetMeshSectionVisible(J,!Near);
                for(int J=0;J<F.ChestSections;++J)F.Body->SetMeshSectionVisible(F.BodySections+J,Near);
                F.Limbs[6]->SetVisibility(Near);
                F.bHeadArticulated=Near;
            }
        }else if(Revealed && F.Limbs[6])F.Limbs[6]->SetVisibility(false);
        const bool Down = Actor.hp <= 0;
        const bool FrozenHorde=Enemy && !Game.adventure && Game.hordeFrozen();
        if(FrozenHorde)Dt=0;
        const float Cry=FrozenHorde && Game.dragon.state==11?Ease((Game.dragon.phase-.015f)/.215f)*(1.f-Ease((Game.dragon.phase-.66f)/.34f)):0.f;
        if(!Enemy || Actor.stun<=0)F.PoseClock+=Dt;
        const float T = Enemy?F.PoseClock:Game.age + Index * 1.781f;
        const float Run = Enemy ? FMath::Clamp((Actor.speed - 1.f) / 4.f, 0.f, 1.f) : 0;
        const float Move = Actor.stun > 0 || Down ? 0 : Actor.moving;
        F.Moving += (Move-F.Moving) * (1 - FMath::Exp(-14.f*Dt));
        const float Pace = Enemy ? FMath::Lerp(4.4f,12.9f,Run)*F.Cadence : 10.5f;
        if (Actor.stun <= 0 && !Down) F.Stride += Dt * Pace * F.Moving;
        const float JumpLift=Index<Game.localPlayers?Game.player(Index).jumpHeight:0.f;
        const float Air=!Mounted?FMath::Min(1.f,JumpLift*2.f):0.f;
        const float LegPhase=Enemy?F.Stride+F.Guard*F.Drag*(1-Run)*FMath::Cos(F.Stride):F.Stride;
        const float Step = Mounted?0.f:FMath::Sin(LegPhase)*F.Moving*(1.f-Air);
        // Contact coincides with the simulation's hit frame. The striking
        // shoulder recoils first while the counterarm stays braced.
        const float Contact=Enemy ? Ease(Actor.casting/.38f) : 0;
        float Prepare=0;
        if (Enemy && Actor.stun<=0 && Actor.casting<=0 && Actor.attack>0 && Actor.attack<.32f)
        {
            float Dist2=100;
            for(const auto& Ally:Game.party) if(Ally.hp>0)
            {
                const auto Gap=Actor.p-Ally.p;
                Dist2=FMath::Min(Dist2,Gap.dot(Gap));
            }
            if(Dist2<(Model==6?4.9f:2.8f)) Prepare=Ease(1-Actor.attack/.32f);
        }
        const float StrikeSide=(Index%2) ? 1.f : -1.f;
        const float AimYaw = FMath::RadiansToDegrees(FMath::Atan2(-Actor.dir.x, Actor.dir.z));
        const float SeatTurn=Mounted?FMath::Clamp(FMath::FindDeltaAngleDegrees(CentaurYaw,AimYaw),-44.f,44.f):0.f;
        const float Yaw=Mounted?CentaurYaw+SeatTurn:AimYaw;
        const float Flinch = FMath::Min(1.f, Actor.hurt * 7) * (Enemy && bSpellPreview ? 19 : 5);
        const FCastPose Cast = Enemy ? FCastPose{} : Gesture(Game, Index);
        const FCastForm Form = FormFor(Cast.Kind);
        const float Habit=Enemy?(1-FMath::Max(Contact,Prepare))*(1-.58f*Run):0.f;
        const float Moment=T/F.GazePeriod,Beat=FMath::FloorToFloat(Moment),Phase=Moment-Beat;
        const float Glance=Enemy?FMath::Sin(Beat*1.79f+Index*1.781f)*(Ease((Phase-.05f)/.26f)-Ease((Phase-.62f)/.27f))*(1-.92f*F.Moving):0.f;
        if(Enemy){
            const float Turn=F.bFirstHeading||Dt<=0?0.f:FMath::Clamp(FMath::FindDeltaAngleDegrees(F.LastHeading,AimYaw)/Dt,-180.f,180.f);
            F.TurnLead+=(Turn-F.TurnLead)*(1-FMath::Exp(-9.f*Dt));
            F.LastHeading=AimYaw;F.bFirstHeading=false;
        }
        const float Twist = Enemy ? StrikeSide*(16*Contact-11*Prepare)+Habit*(5*Glance+F.Attitude*2)+.035f*F.TurnLead : Form.WindTwist * Cast.Wind + Form.ReachTwist * Cast.Reach;
        const float Vault=Enemy&&Actor.entryPhase==3?FMath::Sin(PI*Actor.entryT):0.f;
        const float Rake=Enemy&&Actor.entryPhase==2?.5f-.5f*FMath::Cos(2*PI*Actor.entryT):0.f;
        const float Lean = Enemy ? Vault*23+Rake*7-Cry*11+ (4 + Run * 19) * F.Moving + Contact * 13 - Prepare * 4 + Habit*(2.6f+F.Attitude*4.2f) : -5 * Cast.Wind + 6 * Cast.Reach;
        const float Bob = Mounted ? RiderBaseCM[Index]+CentaurBob : Down ? 32.f : FMath::Abs(Step) * (Enemy ? 1.8f + 4.2f * Run : 4.f)
                          + FMath::Sin(T * 2.7f) * .5f - Cast.Wind * 3.f;
        const FRotator Rot(Down ? 80 : Lean - Flinch, Yaw + Twist, Step * (Enemy ? 4.1f - Run * 2.5f : 2.1f));
        const FVector FootShift = Enemy ? FRotator(0,Yaw,0).RotateVector(FVector(Run * F.Moving * 18,0,0)) : FVector::ZeroVector;
        F.Body->SetWorldLocationAndRotation(Position(Actor.p,Enemy?Actor.entryLift-WhirlpoolDepth(Game,Actor):JumpLift) + Up * Bob + FootShift, Rot);
        for (int I = 1; I < 3; ++I)
        {
            const float Side = I % 2 ? -1 : 1;
            const float Drive = Enemy ? (16 + 36 * Run) * (Side==F.Guard ? 1-(.16f+.17f*F.Drag)*(1-Run) : 1) : 31;
            const float Lift = FMath::Max(0.f, Side * FMath::Cos(LegPhase)) * F.Moving;
            if (F.Limbs[I])
            {
                // The thighs angle over the barrel while the boots rest beside the saddle.
                F.Limbs[I]->SetRelativeRotation(Fitted?FRotator(0,-SeatTurn-Twist,0):Mounted?FRotator(-24.f,Side*8.f,-Side*26.f)
                    : FRotator(Drive * Side * Step - Vault*(I==1?54.f:26.f) - Twist*.15f - Air*(I==1?20.f:32.f), -Twist*.64f, Side * Cast.Wind * 3));
                F.Limbs[I]->SetRelativeScale3D(Mounted?FVector::OneVector:FVector(1,1,1 - Lift*(Enemy ? .025f + .074f*Run : .036f)));
            }
        }
        for (int I = 3; I <= 4; ++I)
        {
            if (!F.Limbs[I]) continue;
            const float Side = I==3 ? -1 : 1;
            FRotator Arm;
            if(Model==7){
                Arm=FRotator(-Side*23*Step+32*Contact,0,Side*3);
            }
            else if (Enemy)
            {
                const bool Lead=Side==StrikeSide;
                const float Drag=Side*(Model==5?5.f:9.f)*(1-Run);
                Arm=FRotator(17-31*Run+Drag-Side*Step*(8+27*Run)
                                  -(Lead?51.f:18.f)*Contact+(Lead?22.f:-9.f)*Prepare,
                             Side*(7-5*Run+Prepare*(Lead?20.f:8.f)-Contact*(Lead?23.f:5.f))+Step*Run*7,
                             Side*(6+7*Run+Contact*(Lead?19.f:7.f)));
            }
            else
            {
                const FRotator Wind = I==3 ? Form.WandWind : Form.FocusWind;
                const FRotator Reach = I==3 ? Form.WandReach : Form.FocusReach;
                Arm = Wind * Cast.Wind + Reach * Cast.Reach;
                Arm.Pitch += -Side * Step * 14 * (1-Cast.Wind) + Side * 8 * Cast.Tail;
                Arm.Yaw += Side * Cast.Circle * Form.Arc * FMath::Sin(PI*Cast.Phase*1.7f);
                Arm.Roll += Side * (Cast.Circle*Form.Arc*.40f + Cast.Tail*23.f);
            }
            if(Mounted) Arm.Yaw+=FMath::Clamp(FMath::FindDeltaAngleDegrees(Yaw,AimYaw),-58.f,58.f)*(Cast.Wind+Cast.Reach);
            if(Enemy && Model<=6){
                const float Shoulder=Habit*(Side==F.Guard?1.f:-.52f);
                Arm.Pitch+=Shoulder*(7.5f+14*F.Drag);Arm.Roll+=Shoulder*Side*(6+3*F.Attitude);
            }
            Arm.Pitch-=Vault*(I==3?65.f:53.f)+Rake*(I==3?48.f:27.f);
            Arm.Roll+=Side*Cry*26;
            F.Limbs[I]->SetRelativeRotation(Arm);
        }
        if(F.bHeadArticulated){
            const float Anticipate=F.TurnLead*.11f*(1-Contact);
            F.Limbs[6]->SetRelativeRotation(FRotator(-Lean*.40f-Cry*28+Habit*(2+F.Attitude*4),
                Anticipate+Habit*(Glance*(21+9*F.Drag)-F.Attitude*3)-Twist*.45f,
                Habit*(F.Attitude*7+2*FMath::Sin(T*1.8f))));
        }
        if (F.Limbs[5]) F.Limbs[5]->SetRelativeRotation(FRotator(F.Moving * 11 + Step * 4 + Cast.Tail * 6, -Twist*.46f, Step * 3));
        const uint32 Status = Down ? Blood : Actor.stun > 0 ? Frost : Actor.hex > 0 ? Violet
                              : Actor.shield > 0 ? Frost : Actor.boostTime > 0 ? Jade : 0;
        F.Aura->SetVisibility(Status != 0);
        if (Status)
        {
            F.Aura->SetMaterial(0, Paint(Status));
            F.Aura->SetWorldLocationAndRotation(Position(Actor.p,(Mounted?Game.riderLift(Index):0.f)+(Down ? .05f : .62f + .47f * FMath::Sin(T * 4))),
                                                 FRotator(0, T * 65, 0));
            F.Aura->SetWorldScale3D(FVector(Down ? .76 : .61));
        }
    }

    FMesh* MakeHand(int Model, int Side, bool& Detailed)
    {
        FModel Near;
        const FString FileName = FString::Printf(TEXT("hands%d%c.bin"), Model, Side == 0 ? 'R' : 'L');
        if (Near.Load(FileName, Model, true, LitSurface != nullptr))
        {
            Detailed = true;
            return MeshAt(Near.Parts[0], FVector::ZeroVector);
        }
        const int Bone = Side + 3;
        // Omit the upper arm at the elbow so the shoulder never crosses the lens.
        FGeometry Forearm;
        for (const auto& Entry : Models[Model].Parts[Bone].Sections)
        {
            const auto& Source = Entry.Value;
            FSection Section;
            for (int I = 0; I < Source.Indices.Num(); I += 3)
            {
                const int32* Tri = Source.Indices.GetData() + I;
                if (FMath::Min3(Source.Points[Tri[0]].X, Source.Points[Tri[1]].X, Source.Points[Tri[2]].X) > -15.)
                    continue;
                Section.Indices.Append(Tri, 3);
            }
            if (Section.Indices.IsEmpty()) continue;
            Section.Points = Source.Points;
            Section.Normals = Source.Normals;
            Section.Colors = Source.Colors;
            Section.UV = Source.UV;
            Forearm.Sections.Add(Entry.Key, MoveTemp(Section));
        }
        return MeshAt(Forearm, FVector::ZeroVector);
    }

    void PlaceHands(const Night::Simulation& Game, float Dt, int Seat)
    {
        if (!bFirstPerson) return;
        const auto& Hero = Game.party[Seat];
        const float Age = Game.age;
        const FCastPose Stroke = Gesture(Game,Seat);
        const FCastForm Form = FormFor(Stroke.Kind);
        auto* Controller = Viewers[Seat].Get();
        auto& Rig=HandRig[Seat];
        auto* Camera = Controller ? Cast<ACameraActor>(Controller->GetViewTarget()) : nullptr;
        if (!Camera) return;
        const FTransform View = Camera->GetCameraComponent()->GetComponentTransform();
        const float FovScale = FMath::Tan(FMath::DegreesToRadians(Camera->GetCameraComponent()->FieldOfView * .5f));
        const float Stride = FMath::Sin(Age * 10.5f) * Hero.moving;
        const float Breathing = FMath::Sin(Age * 1.76f);
        const float TargetKick = Stroke.Reach;
        const float Response = TargetKick > Rig.Kick ? 31.f : 14.f;
        Rig.Kick += (TargetKick - Rig.Kick) * (1.f - FMath::Exp(-Dt * Response));
        const float CastAmount = Stroke.Reach;
        if (!bHandArt && !HandFill)
        {
            HandFill = Component<UDirectionalLightComponent>();
            HandFill->SetCastShadows(false);
            HandFill->SetLightingChannels(false, true, false);
            HandFill->SetLightColor(Tint(0xffe6d7), true);
            HandFill->SetIntensity(1.9f);
        }
        const FVector FillDirection = View.TransformVectorNoScale(FVector(.49, -.63, -.6));
        if (Seat==0 && HandFill) HandFill->SetWorldRotation(FillDirection.Rotation());
        // Keep both props close enough to the camera to avoid clipping into a nearby wall.
        constexpr float Scale = .36f;
        for (int I = 0; I < 2; ++I)
        {
            if (!bHandArt && !Rig.Mesh[I])
            {
                Rig.Mesh[I] = MakeHand(Hero.type, I,Rig.Detailed[I]);
                SetHiddenFor(Viewers[1-Seat].Get(),Rig.Mesh[I],true);
                Rig.Mesh[I]->SetLightingChannels(true, true, false);
                Rig.Mesh[I]->SetVisibility(!bHandArt);
            }
            const float Side = I == 0 ? 1.f : -1.f;
            const float Sway = Side * Stride * 2 + FMath::Sin(Age * 2.5f) * .8f;
            if (Rig.Detailed[I] || bHandArt)
            {
                // The near-field sculpt uses metres in camera space. Apply a
                // wrist-centred gesture, then bring it inside the wall clearance.
                const FVector Wrist = NearGrip[I];
                const float Step = Stride * .35f;
                const float X = I == 0 ? -.066f * Rig.Kick : .005f * Breathing;
                const float Y = I == 0 ? .018f * Rig.Kick + .010f * Step : .013f * Step;
                const float Z = I == 0 ? .009f * Breathing : 0;
                const FRotator Prep = I==0 ? Form.WandWind : Form.FocusWind;
                const FRotator Finish = I==0 ? Form.WandReach : Form.FocusReach;
                FRotator WristArc = Prep * (Stroke.Wind*.32f) + Finish * (Stroke.Reach*.29f);
                WristArc.Roll += Side * (Stroke.Circle*.6f*Form.Arc + 8*Stroke.Tail);
                const FQuat Turn = WristArc.Quaternion() * FQuat(FVector(0, -1, 0), X) * FQuat(-Up, Y) * FQuat(FVector(1, 0, 0), Z);
                FVector Travel = I == 0 ? FVector(4.1 * Rig.Kick, -.9 * Rig.Kick, .2 * Breathing - .5 * Step + .8 * Rig.Kick)
                                             : FVector(0, 0, .27 * Breathing + .5 * Step + .5 * Rig.Kick);
                Travel += FVector(-Stroke.Wind * 2.9f, Side * Stroke.Circle * Form.Arc*.13f, Stroke.Wind*2.5f - Stroke.Tail*1.5f);
                const float Lowered=1.f-Game.player(Seat).handsReady;
                Travel+=FVector(-2.2f,Side*4.5f,I==0?-14.2f:-17.3f)*Lowered;
                constexpr float HandScale = .53f;
                const FVector Offset = (Wrist - Turn.RotateVector(Wrist) + Travel) * HandScale;
                const FTransform Pose(View.GetRotation() * Turn, View.TransformPosition(Offset), FVector(HandScale));
                if (Rig.Mesh[I] && !bHandArt) Rig.Mesh[I]->SetWorldTransform(Pose);
                if (I == 0) Rig.WandTip = Pose.TransformPosition(NearWandTip);
                else Rig.Focus = Pose.TransformPosition(NearFocus);
                continue;
            }
            const FVector Grip(63 + CastAmount * 7, Side * (32 + Sway) * FovScale,
                               (-21 + Sway + CastAmount * 4) * FovScale);
            const FVector LocalGrip = FVector(-39.2, -Side * 48.6, 122.5) - Models[Hero.type].Joint[I + 3];
            const FQuat Rotation = FRotator(14 + CastAmount * 16, 180 - Side * (13 + CastAmount * 5), Sway).Quaternion();
            const FVector Offset = (Grip - Rotation.RotateVector(LocalGrip)) * Scale;
            Rig.Mesh[I]->SetWorldTransform(FTransform(View.GetRotation() * Rotation,
                                                   View.TransformPosition(Offset), FVector(Scale)));
            if (I == 0) Rig.WandTip = Rig.Mesh[I]->GetComponentTransform().TransformPosition(Models[Hero.type].Tip - Models[Hero.type].Joint[3]);
            else Rig.Focus = Rig.Mesh[I]->GetComponentTransform().TransformPosition(Models[Hero.type].Focus - Models[Hero.type].Joint[4]);
        }
        if (bHandArt)
        {
            int32 Width, Height;
            Controller->GetViewportSize(Width,Height);
            const auto* Local=Controller->GetLocalPlayer();
            const FVector2D OriginUV=Local?Local->Origin:FVector2D::ZeroVector;
            const FVector2D Span=Local?Local->Size:FVector2D(1,1);
            const FVector2D Tip=OriginUV+CastUV[Seat]*Span, Orb=OriginUV+FocusUV[Seat]*Span;
            FVector Origin, Direction;
            if (Width>0 && Height>0 && Controller->DeprojectScreenPositionToWorld(Tip.X*Width,Tip.Y*Height,Origin,Direction))
                Rig.WandTip = View.GetLocation() + Direction * 45;
            if (Width>0 && Height>0 && Controller->DeprojectScreenPositionToWorld(Orb.X*Width,Orb.Y*Height,Origin,Direction))
                Rig.Focus = View.GetLocation() + Direction * 45;
        }
        if (Rig.Detailed[1] && !bHandArt)
        {
            const FVector At = Rig.Mesh[1]->GetComponentTransform().TransformPosition(NearFocus);
            if (!Rig.FocusLight)
            {
                Rig.FocusLight = Light(At, Night::roster[Hero.type].color, 0, 36);
                Rig.FocusLight->SetLightingChannels(false, true, false);
                Rig.FocusLight->SetIntensityUnits(ELightUnits::Candelas);
                Rig.FocusLight->SetSourceRadius(1.8f);
            }
            Rig.FocusLight->SetWorldLocation(At);
            Rig.FocusLight->SetIntensity(.14f + .19f * Rig.Kick + .02f * Breathing);
        }
    }

    void SwitchView(bool bEnabled)
    {
        bFirstPerson = bEnabled;
        if (StormDeck) return;
        if (Figures[0].Body) Figures[0].Body->SetVisibility(!bEnabled || HasSplitViews(), true);
        if (HandFill) HandFill->SetVisibility(bEnabled && !bHandArt);
        for(int Seat=0;Seat<2;++Seat){
            if(HasSplitViews())FilterFigure(Figures[Seat],Seat,bEnabled);
            auto& Rig=HandRig[Seat];
            if(Rig.FocusLight)Rig.FocusLight->SetVisibility(bEnabled && !bHandArt);
            for(auto* Mesh:Rig.Mesh)if(Mesh)Mesh->SetVisibility(bEnabled && !bHandArt);
        }
    }

    void Spawn(EShape Shape, uint32 Color, FVector Origin, FVector Velocity, float Life, float Radius)
    {
        if (Effects.Num() >= 144) return;
        auto& Pool = Spare[int(Shape)];
        const auto& Geometry = Shape == EShape::Beam ? BeamShape : Shape == EShape::Ring ? RingShape : ShardShape;
        FMesh* Mesh = Pool.IsEmpty() ? MeshAt(Geometry, Origin) : Pool.Pop(EAllowShrinking::No);
        Mesh->SetMaterial(0, Paint(Color));
        Mesh->SetVisibility(true);
        if (Shape == EShape::Beam)
            Mesh->SetWorldLocationAndRotation(Origin, FQuat::FindBetweenNormals(Up, Velocity.GetSafeNormal()));
        if (Shape == EShape::Ring)
            Mesh->SetWorldRotation(Velocity.IsNearlyZero() ? FQuat::Identity : FQuat::FindBetweenNormals(Up,Velocity.GetSafeNormal()));
        Effects.Add(FEffect{Mesh, Shape, Origin, Velocity, 0, Life, Radius});
    }

    FVector RiderSightPoint(const Night::Simulation& Game,float Distance)const
    {
        const auto& Ray=Game.riderSight;
        if(Ray.slope<-.001f)Distance=FMath::Min(Distance,(Ray.height-.08f)/-Ray.slope);
        const auto P=Game.party[Game.mountOwner].p+Ray.offset+Ray.dir*Distance;
        return Position(P,Ray.height+Ray.slope*Distance);
    }

    FVector WandPoint(const Night::Simulation& Game,int Who) const
    {
        if (bFirstPerson && Who<Game.localPlayers) return HandRig[Who].WandTip;
        const auto& Caster = Game.party[Who];
        const auto& Model = Who<Game.localPlayers&&bSaddlePose[Who]?RiderModel[Who]:Models[Caster.type];
        auto* Wand = Figures[Who].Limbs[3];
        return Wand ? Wand->GetComponentTransform().TransformPosition(Model.Tip-Model.Joint[3]) : Position(Caster.p,1.4f);
    }

    void CastingEffects(const Night::Simulation& Game,int Seat)
    {
        auto& Display=Casting[Seat];
        const auto& Player=Game.player(Seat);
        const FCastPose Cast = Gesture(Game,Seat);
        if (Cast.Stage == 0 && Display.LastStage == 0) return;
        const auto& Hero = Game.party[Seat];
        const uint32 Color = Night::roster[Hero.type].color | Lit;
        const auto& Model = bSaddlePose[Seat]?RiderModel[Seat]:Models[Hero.type];
        auto* FocusArm = Figures[Seat].Limbs[4];
        const FVector Wand = WandPoint(Game, Seat);
        const FVector Focus = bFirstPerson ? HandRig[Seat].Focus : FocusArm
            ? FocusArm->GetComponentTransform().TransformPosition(Model.Focus-Model.Joint[4]) : Wand;
        FVector Forward = Position(Hero.dir).GetSafeNormal();
        if (Player.target==Night::MaxDead) Forward=(Position(Game.dragon.p,Game.adventure?2.3f:2.3f*Game.dragon.scale)-Wand).GetSafeNormal();
        else if (Player.target>=0 && Player.target<Night::MaxDead) Forward=(Position(Game.dead[Player.target].p,1.15f)-Wand).GetSafeNormal();
        else if(Game.mounted(Seat)&&Game.riderSight.dir.dot(Game.riderSight.dir)>.9f)
            Forward=(RiderSightPoint(Game,12)-Wand).GetSafeNormal();
        if (Cast.Kind==Night::meteor || Cast.Kind==Night::storm) Forward = (Forward*.34 + Up).GetSafeNormal();
        if (Forward.IsNearlyZero()) Forward = FVector(1,0,0);
        FVector Side, Lift;
        Forward.FindBestAxisVectors(Side,Lift);
        const float Near = bFirstPerson ? .21f : 1.f;
        if (!Display.Lamp && Cast.Stage)
        {
            Display.Lamp = Light(Wand,Color,0,420);
            Display.Lamp->SetIntensityUnits(ELightUnits::Candelas);
            Display.Lamp->SetSourceRadius(6.f);
        }
        const float Gather = Cast.Stage == 1 ? Ease(Cast.Phase) : 0;
        if (Display.Lamp)
        {
            Display.Lamp->SetWorldLocation(Wand + Forward * Near * 4);
            Display.Lamp->SetIntensity((Gather * 27.f + Cast.Reach * 133.f) * (bFirstPerson ? .045f : 1.f));
        }
        if (Cast.Stage == 1)
        {
            if (!Display.Ring)
            {
                Display.Ring = MeshAt(RingShape,Wand);
                Display.Ring->SetMaterial(0,Paint(Color));
                for (int I=0; I<7; ++I)
                {
                    Display.Motes[I] = MeshAt(ShardShape,Wand);
                    Display.Motes[I]->SetMaterial(0,Paint(I%3==0 ? Star : Color));
                }
            }
            Display.Ring->SetVisibility(true);
            Display.Ring->SetWorldLocationAndRotation(Wand,FQuat::FindBetweenNormals(Up,Forward));
            Display.Ring->SetWorldScale3D(FVector(Near * (.17f - .12f*Gather)));
            for (int I=0; I<7; ++I)
            {
                auto* Mote = Display.Motes[I];
                Mote->SetVisibility(true);
                const float S = FMath::Frac(Cast.Phase*(1.5f+Display.GatherSeconds) + I/7.f);
                const float Angle = 2 * PI * (S + Game.age*.58f + I*.17f);
                const FVector Around = Side*FMath::Cos(Angle) + Lift*FMath::Sin(Angle);
                const FVector P = FMath::Lerp(Focus,Wand,Ease(S)) + Around*(FMath::Sin(PI*S)*18 + 4)*Near;
                Mote->SetWorldLocationAndRotation(P,FRotator(Angle*47,Angle*33,0));
                Mote->SetWorldScale3D(FVector(Near*(1.4f+1.9f*Gather)));
            }
        }
        else if (Display.Ring)
        {
            Display.Ring->SetVisibility(false);
            for (auto* Mote : Display.Motes) Mote->SetVisibility(false);
        }
        if (Cast.Stage==2 && Display.LastStage!=2)
        {
            const bool Shield = Cast.Kind==Night::ward || Cast.Kind==Night::heal || Cast.Kind==Night::sanctuary || Cast.Kind==Night::haste;
            Spawn(EShape::Ring,Color,Wand,Forward,.21f,Near*(Shield ? .58f : .28f));
            for (int I=0; I<9; ++I)
            {
                const float Angle = 2*PI*I/9;
                const FVector Around = Side*FMath::Cos(Angle) + Lift*FMath::Sin(Angle);
                const FVector Direction = (Forward + Around*(Shield ? .82f : .19f + (I%3)*.1f)).GetSafeNormal();
                Spawn(EShape::Shard,I%3 ? Color : Star,Wand,Direction*((300+50*(I%4))*Near),.14f+.025f*(I%4),Near*(4+I%3));
            }
        }
        Display.LastStage = Cast.Stage;
    }

#include "VigilSchoolParts.inl"
#include "VigilSchools.inl"

    void ShowEvent(const Night::Simulation& Game, int EventIndex)
    {
        const auto& Event=Game.events[EventIndex];
        if(bSpellPreview && Event.type==Night::Impact)
        {
            const FVector Contact=Position(Event.a,1.05f);
            for(int I=0;I<5;++I)
                Spawn(EShape::Shard,I%2?Star:Flame,Contact,Radial(I*2.4f)*129+Up*(78+I*39),.29f,5);
            return;
        }
        if(Event.type==Night::Release || Event.type==Night::SeedShot)
        {
            BeginSchool(Game,EventIndex);
            return;
        }
        // Chain jumps (who=-1) and cones are drawn from their release path.
        if(Event.type==Night::Beam && Event.slot>0)return;
        if(Event.type==Night::MirrorReturn){
            const FVector Center=Position(Event.a,1.24f*Game.rivalScale());
            const FVector Normal=Position(Event.b-Event.a).GetSafeNormal();
            const FVector Right=Up^Normal;
            for(int I=0;I<6;++I){
                const float A=2*PI*I/6;
                const FVector Ray=Right*FMath::Cos(A)+Up*FMath::Sin(A);
                Spawn(EShape::Shard,Frost,Center+Ray*12,Ray*190+Normal*90,.23f,4);
            }
            return;
        }
        if(Event.type>=Night::AdventureRoom) return; // The dungeon presenter owns chamber and duel cues.
        if (Event.type==Night::DragonHit)
        {
            const FVector Wound=Position(Game.dragon.p,Game.adventure?1.24f*Game.rivalScale():2.15f*Game.dragon.scale);
            for(int J=0;J<4;++J)
            {
                const FVector Out=Radial(Game.age*8+J*PI*.5f);
                Spawn(EShape::Shard,J==0?Star:Game.adventure?Violet:DragonColors[Map],Wound+Out*48,Out*127+Up*64,.26f,3.2f);
            }
            return;
        }
        if (Event.type==Night::DragonWake || Event.type==Night::DragonInhale || Event.type==Night::DragonBreath ||
            Event.type==Night::DragonSlain) return;
        if (Event.type == Night::Round || Event.type == Night::Impact) return;
        if (Event.type == Night::Gather)
        {
            if(Event.who>=0 && Event.who<Game.localPlayers) Casting[Event.who].GatherSeconds = Event.size;
            return;
        }
        const int Caster = FMath::Clamp(Event.who, 0, 3);
        uint32 Color = Lit | Night::roster[Game.party[Caster].type].color;
        FVector P = Position(Event.a, .07f);
        float Size = Event.size;
        int Sparks = 7;
        if (Event.type == Night::Beam || Event.type == Night::BlinkTravel)
        {
            FVector From = Position(Event.a, 1.28f+(Event.who>=0 && Event.who<Game.localPlayers?Game.player(Event.who).jumpHeight:0.f));
            if (Event.type == Night::Beam && Event.who >= 0)
                From = WandPoint(Game,Caster);
            const bool AtDragon=Game.dragon.state>=2 && (Event.b-Game.dragon.p).length()<.07f;
            P=Position(Event.b,AtDragon?(Game.adventure?1.24f*Game.rivalScale():2.16f):1.16f);
            if(Event.type==Night::Beam&&Event.who>=0&&Event.who<Game.localPlayers&&Game.player(Event.who).target<0&&Game.mounted(Event.who)&&
               Game.riderSight.dir.dot(Game.riderSight.dir)>.9f)
                P=RiderSightPoint(Game,(Event.b-Event.a).length());
            const FVector D = P - From;
            if (!D.IsNearlyZero())
            {
                Spawn(EShape::Beam, Color, From, D, .18f, Size * 3.4f);
                if (Size >= 3)
                {
                    const FVector Spread = (Up ^ D) * .28;
                    for (int J : {-2, -1, 1, 2}) Spawn(EShape::Beam, Color, From, D + Spread * J, .25f, 3.7f);
                }
            }
            Sparks = 4;
        }
        else
        {
            switch (Event.type)
            {
            case Night::Hit: P = Position(Event.b, .91f); Color = Event.size > 0 ? Blood : Frost; Size = .62f; break;
            case Night::Fall: Color = Event.who == 1 ? Flame : Jade; Sparks = 10; Size = .9f; break;
            case Night::Strike: Spawn(EShape::Beam, Color, P, Up * 1460, .4f, 26); Sparks = 21; break;
            case Night::Learned: case Night::Purchase:
                Color=Star;
                if(Event.type==Night::Purchase || Event.slot>=7)
                {
                    OpenTime=1.45f;
                    P=Position(Game.arena().chest,.75f);
                    Color=SealColor(Map);
                }
                Size=2.7f; break;
            case Night::Rescue: case Night::Offering: Color = Jade; Size = 3; break;
            case Night::Opened: return; // Transition effects originate at the opening itself.
            default: break;
            }
            Spawn(EShape::Ring, Color, P, FVector::ZeroVector, .56f, Size);
        }
        for (int J = 0; J < Sparks; ++J)
        {
            const FVector Drift = Radial(J * 2.4f + Game.age) * (85 + (J * 97) % 244) + Up * (173 + (J * 71) % 258);
            Spawn(EShape::Shard, Color, P, Drift, .38f + .04f * (J % 5), 4 + J % 5);
        }
        Flash->SetWorldLocation(P + Up * 54);
        Flash->SetLightColor(Tint(Color & 0xffffff), true);
        FlashTime = .24f;
    }

#include "VigilDragonView.inl"
#include "VigilCentaur.inl"
#include "VigilShardLoot.inl"
#include "VigilNecromancer.inl"

    void Advance(const Night::Simulation& Game, float Dt)
    {
        if(!Game.adventure) UpdateWardLayers(Game);
        if(!Viewers[0].IsValid()) Viewers[0]=Owner->GetWorld()->GetFirstPlayerController();
        if(Game.localPlayers==2 && !Viewers[1].IsValid()) Viewers[1]=UGameplayStatics::GetPlayerController(Owner.Get(),1);
        DrawShardLoot(Game);
        if(Game.centaurVisible()) DrawCentaur(Game,Dt);
        for (int I = 0; I < Game.partySize(); ++I) Pose(Game,I,Dt);
        for(int Seat=0;Seat<Game.localPlayers;++Seat)PlaceHands(Game,Dt,Seat);
        if(Game.adventure){if(!Game.meadowActive) DrawAster(Game,Dt);}
        else DrawDragon(Game,Dt);
        for (int I = 0; I < Night::MaxDead; ++I) Pose(Game,I+4,Dt);
        for(auto& S:Seals)
        {
            const bool Closed=Game.sealed(S.Row,S.Hole);
            S.Mesh->SetVisibility(Closed);
            if(S.Closed && !Closed)
            {
                const auto& Hole=Game.arena().seals[S.Row].holes[S.Hole];
                const FVector Edge=Hole.vertical ? FVector(1,0,0) : FVector(0,1,0);
                const FVector At=Position({Hole.x,Hole.z});
                const uint32 Rune=S.Rune;
                for(int J=0;J<9;++J)
                {
                    const float Sweep=(J-4)*.25f;
                    const FVector Start=At+Edge*(Sweep*Hole.w*43)+Up*(118+60*(1-Sweep*Sweep));
                    // Frost falls like splinters. Forge sparks rise and forest
                    // motes lift outward toward the roots on each side.
                    const FVector Velocity=Edge*(Sweep*(Map==2?190:80))+Up*(Map==0?-114:Map==1?234:107);
                    Spawn(EShape::Shard,J%4?Rune:Star,Start,Velocity,.42f+.035f*(J%4),4.8f);
                }
                Spawn(EShape::Ring,Rune,At+Up*9,FVector::ZeroVector,.44f,1.5f);
            }
            S.Closed=Closed;
        }
        for (int I = 0; I < Game.eventCount; ++I) ShowEvent(Game, I);
        AdvanceSchools(Game,Dt);
        for(int Seat=0;Seat<Game.localPlayers;++Seat)CastingEffects(Game,Seat);
        for (int I = 0; I < 12; ++I)
        {
            const auto& Zone = Game.zones[I];
            // Show each pod’s blast radius at its impact point.
            if (Zone.life <= 0 || Game.spell(Zone.slot,Zone.owner).kind==Night::sentry)
            {
                if (Zones[I]) Zones[I]->SetVisibility(false);
                continue;
            }
            const auto& Spell = Game.spell(Zone.slot,Zone.owner);
            if (!Zones[I]) Zones[I] = MeshAt(RingShape, Position(Zone.p));
            Zones[I]->SetVisibility(true);
            Zones[I]->SetMaterial(0, Paint(Lit | Night::roster[Game.party[Zone.owner].type].color));
            Zones[I]->SetWorldLocation(Position(Zone.p, .08f));
            Zones[I]->SetWorldScale3D(FVector(Spell.radius * (1 + .014f * FMath::Sin(Game.age * 8))));
        }
        OpenTime = FMath::Max(0.f, OpenTime - Dt);
        if(LidMesh && (OpenTime>0 || LidOpen>0))
        {
            const float Target=Ease(OpenTime/.43f);
            LidOpen+=(Target-LidOpen)*(1-FMath::Exp(-(Target>LidOpen?12.f:16.f)*Dt));
            if(OpenTime==0 && LidOpen<.001f) LidOpen=0;
            LidMesh->SetRelativeRotation(FRotator(-78*LidOpen,0,0));
            Lamps[0]->SetWorldLocation(Position(Game.arena().chest,.87f+.23f*LidOpen));
            Lamps[0]->SetIntensity(770+LidOpen*(3700+270*FMath::Sin(Game.age*16)));
        }
        for (int I = 0; I < 3; ++I)
        {
            if(!Tokens[I]) continue;
            const bool Active = !I || !(Game.blessings & (1 << (I - 1)));
            Tokens[I]->SetVisibility(Active);
            Lamps[I]->SetVisibility(Active);
            const float T = Game.age * 2.5f + I;
            FVector P = Tokens[I]->GetComponentLocation();
            P.Z = (I==0 ? 159 + 41*LidOpen : 175) + 10 * FMath::Sin(T);
            Tokens[I]->SetWorldLocationAndRotation(P, FRotator(44, T * 36, 0));
        }
        FlashTime = FMath::Max(0.f, FlashTime - Dt);
        Flash->SetIntensity(FlashTime * 14000);
        for (int I = Effects.Num() - 1; I >= 0; --I)
        {
            auto& E = Effects[I];
            const float Fade = 1 - E.Time / E.Life;
            if (Fade <= 0)
            {
                E.Mesh->SetVisibility(false);
                Spare[int(E.Shape)].Add(E.Mesh);
                Effects.RemoveAtSwap(I, 1, EAllowShrinking::No);
                continue;
            }
            const float R = E.Radius * Fade;
            if (E.Shape == EShape::Beam)
                E.Mesh->SetWorldScale3D(FVector(R, R, E.Velocity.Size() * .01));
            else if (E.Shape == EShape::Ring)
            {
                E.Mesh->SetWorldLocation(E.Origin + Up * (1 - Fade) * 32);
                E.Mesh->SetWorldScale3D(FVector(E.Radius * (1 - Fade * Fade * .95f)));
            }
            else
            {
                const FVector At = E.Origin + E.Velocity * E.Time - Up * 575 * E.Time * E.Time;
                E.Mesh->SetWorldLocationAndRotation(At, FRotator(E.Time * 250, 0, E.Time * 520));
                E.Mesh->SetWorldScale3D(FVector(R));
            }
            E.Time += Dt;
        }
    }

    void Init(AActor* Host, const Night::Simulation& Game)
    {
        Owner = Host;
        bMeadow = Game.meadowActive;
        Map = bMeadow?2:Game.adventure?0:Game.map;
        auto* Root = NewObject<USceneComponent>(Host);
        Root->SetMobility(EComponentMobility::Movable);
        Host->SetRootComponent(Root);
        Root->RegisterComponent();
        Surface = LoadObject<UMaterialInterface>(nullptr, TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
        if (!Surface) Surface = UMaterial::GetDefaultMaterial(MD_Surface);
        LitSurface = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/NightwardMaterials/M_VigilSurface.M_VigilSurface"));
        ActorPaint = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/NightwardMaterials/M_VigilActor.M_VigilActor"), nullptr, LOAD_NoWarn | LOAD_Quiet);
        Backdrop = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/NightwardMaterials/M_VigilHorizon.M_VigilHorizon"));
        Leaves = LoadObject<UMaterialInterface>(nullptr, TEXT("/Game/NightwardMaterials/M_VigilLeaves.M_VigilLeaves"));
        BeamShape.Rod(FVector::ZeroVector, Up * 100, 1, .48f, Star, 6);
        RingShape.Halo(FVector::ZeroVector, 100, 3.4f, Star);
        ShardShape.Gem(FVector::ZeroVector, .58f, 1.7f, Star);
        TArray<uint8> Anchors;
        if (FFileHelper::LoadFileToArray(Anchors, *(FPaths::ProjectContentDir() / TEXT("Data/poses.bin")))
            && (Anchors.Num()==7*7*3*sizeof(float) || Anchors.Num()==7*8*3*sizeof(float)))
        {
            const int Landmarks=Anchors.Num()/(7*3*sizeof(float));
            for (int Id = 0; Id < 7; ++Id) for (int J = 0; J < Landmarks; ++J)
            {
                float XYZ[3];
                FMemory::Memcpy(XYZ, Anchors.GetData() + (Id * Landmarks + J) * sizeof(XYZ), sizeof(XYZ));
                const FVector PositionCM(-100 * XYZ[2], 100 * XYZ[0], 100 * XYZ[1]);
                if (J == 6) Models[Id].Tip = PositionCM;
                else Models[Id].Joint[J==7?6:J] = PositionCM;
            }
        }
        for (int I = 0; I < 7; ++I)
        {
            if (Models[I].Load(FString::Printf(TEXT("actor%d.bin"), I), I, false, LitSurface != nullptr)) continue;
            UE_LOG(LogTemp, Error, TEXT("Nightward failed to load Data/actor%d.bin"), I);
            auto& Body = Models[I].Parts[0];
            Body.Rod(Up * 8, Up * 143, 43, 26, I < 4 ? Night::roster[I].color : 0x405734, 10);
            Body.Gem(Up * 160, 23, 29, I < 4 ? Star : Jade);
        }
        if (Game.adventure && !Game.meadowActive)
        {
            BoneHound(Models[7]);
            OssuarySentinel(Models[8]);
            BuildAster();
            MageParts[0]->SetVisibility(false, true);
        }
        if(!Game.adventure)
        {
            if(!BuildCentaur()) UE_LOG(LogTemp,Error,TEXT("Nightward failed to load Data/centaur.bin"));
            FitRiders(Game);
        }
        Environment(Game);
        Landmarks(Game);
    }

    void FitRiders(const Night::Simulation& Game)
    {
        // Warm a fitted costume for each human who can claim the saddle.
        TArray<uint8> RestPoses;
        const bool Loaded=FFileHelper::LoadFileToArray(RestPoses,*(FPaths::ProjectContentDir()/TEXT("Data/rider-poses.bin")))&&
            RestPoses.Num()==4*22*sizeof(float);
        for(int Seat=0;Loaded && Seat<Game.localPlayers;++Seat)
        {
            const int Id=Game.party[Seat].type;
            float Pose[22];FMemory::Memcpy(Pose,RestPoses.GetData()+Id*sizeof(Pose),sizeof(Pose));
            RiderBaseCM[Seat]=Pose[0]*100.f;
            for(int J=0;J<7;++J)
            {
                const float* XYZ=Pose+1+3*J;
                const FVector At(-100*XYZ[2],100*XYZ[0],100*XYZ[1]);
                if(J==6)RiderModel[Seat].Tip=At;else RiderModel[Seat].Joint[J]=At;
            }
            bHasRider[Seat]=RiderModel[Seat].Load(FString::Printf(TEXT("rider%d.bin"),Id),Id,false,LitSurface!=nullptr);
            if(bHasRider[Seat])
            {
                SelectFigure(ParkedFigure[Seat],RiderModel[Seat],Id,Seat);
                ParkedFigure[Seat].Body->SetVisibility(false,true);
            }
        }
    }

#include "VigilStormScene.inl"
};
}

void FVigilScene::Build(UWorld* World, const Night::Simulation& Game)
{
    Clear();
    if (!World) return;
    if (AActor* Host = World->SpawnActor<AActor>())
    {
        State = MakeShared<Vigil::FSceneState>();
        State->bFirstPerson = bFirstPerson;
        State->bHandArt = bHandArt;
        for(int Seat=0;Seat<2;++Seat){
            State->CastUV[Seat]=CastScreenPoint[Seat];
            State->FocusUV[Seat]=FocusScreenPoint[Seat];
        }
        State->Init(Host, Game);
    }
}

void FVigilScene::SetMeadowSignText(int Index,const FString& Title,const FString& Lesson)
{
    if (State && State->Owner.IsValid()) State->MeadowSignText(Index,Title,Lesson);
}

void FVigilScene::SetFirstPerson(bool bEnabled)
{
    bFirstPerson = bEnabled;
    if (State && State->Owner.IsValid() && State->bFirstPerson != bEnabled) State->SwitchView(bEnabled);
}

void FVigilScene::SetDungeonCutaway(bool bEnabled)
{
    if(!State || !State->Owner.IsValid() || !State->DungeonCutaway ||
       State->DungeonCutaway->IsVisible()==bEnabled)return;
    State->DungeonVault->SetVisibility(!bEnabled);
    State->DungeonWalls->SetVisibility(!bEnabled);
    State->DungeonCutaway->SetVisibility(bEnabled);
}

void FVigilScene::SetHandArtwork(bool bShowArt)
{
    bHandArt = bShowArt;
    if (State && State->Owner.IsValid())
    {
        State->bHandArt = bShowArt;
        State->SwitchView(bFirstPerson);
    }
}

void FVigilScene::SetCastScreenPoint(FVector2D NormalizedUV,int Seat)
{
    CastScreenPoint[Seat] = NormalizedUV;
    if (State) State->CastUV[Seat] = NormalizedUV;
}

void FVigilScene::SetFocusScreenPoint(FVector2D NormalizedUV,int Seat)
{
    FocusScreenPoint[Seat] = NormalizedUV;
    if (State) State->FocusUV[Seat] = NormalizedUV;
}

void FVigilScene::Update(const Night::Simulation& Game, float Dt)
{
    if (State && State->Owner.IsValid()) State->Advance(Game, Dt);
}

void FVigilScene::UpdateStorm(const Night::Simulation& Game,const Night::Stormflight& Race,float Dt)
{
    if (State && State->Owner.IsValid()) State->StormFrame(Game,Race,Dt);
}

void FVigilScene::ResetSpellPreview(bool bWizardChanged)
{
    if(!State || !State->Owner.IsValid())return;
    State->bSpellPreview=true;
    for(auto& Figure:State->Figures)Figure.PreviewFall=0;
    // Interrupt the previous example immediately, retaining pooled geometry.
    for(const auto& Effect:State->Effects){
        Effect.Mesh->SetVisibility(false);
        State->Spare[int(Effect.Shape)].Add(Effect.Mesh);
    }
    State->Effects.Reset();
    State->SchoolCasts.Reset();
    for(auto& Plant:State->GroundSentries)Plant={};
    for(float& Fade:State->SentryFade)Fade=0;
    State->TrimSchools();
    State->FlashTime=0;
    auto& Hands=State->HandRig[0];
    Hands.Kick=0;
    if(!bWizardChanged)return;
    // These are the only preview components built with a specific wizard's
    // colors or grip geometry. Pose swaps the body model on the next update.
    for(auto* Mesh:Hands.Mesh)if(Mesh)Mesh->DestroyComponent();
    if(Hands.FocusLight)Hands.FocusLight->DestroyComponent();
    Hands={};
    auto& Cast=State->Casting[0];
    if(Cast.Ring)Cast.Ring->DestroyComponent();
    for(auto* Mote:Cast.Motes)if(Mote)Mote->DestroyComponent();
    if(Cast.Lamp)Cast.Lamp->DestroyComponent();
    Cast={};
}

void FVigilScene::Clear()
{
    if (!State) return;
    if (AActor* Host = State->Owner.Get()){
        for(auto& Viewer:State->Viewers)if(auto* PC=Viewer.Get())
            PC->HiddenPrimitiveComponents.RemoveAll([Host](const TWeakObjectPtr<UPrimitiveComponent>& Ref){
                return !Ref.IsValid() || Ref->GetOwner()==Host;
            });
        Host->Destroy();
    }
    State.Reset();
}
