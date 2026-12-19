// The alternate hand style uses Nightward's original four transparent grips.
// A single deformation describes both the canvas mesh and its two magic anchors.
// Keep the bottom edge pinned even when the elbow swings or the wand recoils.
bool IllustratedHands=false;
struct FInkWrist {
    float Roll=0,DX=0,DY=0,Glow=0;
    FVector2D At(int side,float u,float v,float width,float height,bool book) const {
        const float area=width*(book?.48f:1.f);
        const float h=FMath::Min(height*.682f,area*.52f);
        const float w=h*(836.f/941.f);
        const float x=side?width-w:width-area;
        const float sign=side?1.f:-1.f;
        const float dx=(u-(side?.78f:.22f))*w,dy=(v-.92f)*h;
        const float bend=1.f-FMath::SmoothStep(.28f,1.f,v);
        const float cs=FMath::Cos(Roll)-1.f,sn=FMath::Sin(Roll);
        const float shiftX=bend*(dx*cs-dy*sn+DX*h);
        const float shiftY=bend*(dx*sn+dy*cs+DY*h);
        // Extend the outside forearm a little past the canvas to avoid seams.
        return {x+u*w+shiftX+sign*2,height+(v-1)*h+shiftY+1};
    }
} InkWrist[2];
bool InkVisible() const {
    return IllustratedHands&&Eyes>=0&&!InSky()&&!InDraw()&&(!Menu||Reading());
}
TStrongObjectPtr<UTexture2D> HandDye;
int HandSchool=-1;
void PrepareInk(int school){
    if(HandSchool==school)return;
    HandSchool=school;
    HandDye.Reset(FImageUtils::ImportFileAsTexture2D(DataDir()/TEXT("Menu")/FString::Printf(TEXT("grip%d.png"),school)));
    if(!HandDye.IsValid())UE_LOG(LogTemp,Error,TEXT("Missing illustrated grip %d"),school);
}
FVector InkPoint(int school,int side,FVector origin,FQuat view)const{
    static constexpr float Tips[4][4]={{.229f,.253f,.551f,.155f},{.225f,.310f,.574f,.160f},
        {.215f,.368f,.574f,.156f},{.264f,.301f,.545f,.177f}};
    int w=0,h=0;PC->GetViewportSize(w,h);
    if(w<1||h<1){w=1600;h=900;}
    const float* uv=Tips[school]+side*2;
    const FVector2D p=InkWrist[side].At(side,uv[0]*2-side,uv[1],w,h,Reading());
    const float tanHalf=FMath::Tan(FMath::DegreesToRadians(Reading()?46.f:RigView.Field*.5f));
    if(Reading())view=FRotator(Look,Bearing-FMath::RadiansToDegrees(FMath::Atan(.52f*tanHalf)),0).Quaternion();
    const double scale=.55*tanHalf*2/w;
    return origin+view.RotateVector({.55,(p.X-w*.5)*scale,(h*.5-p.Y)*scale});
}
void DrawInk(UCanvas* canvas){
    if(!InkVisible()||InGamePanel||G.over||G.won||!HandDye.IsValid()||!HandDye->GetResource())return;
    using C=FLinearColor;
    static const C color[]={C(.16,.7,1),C(1,.32,.08),C(.19,.89,.33),C(.63,.29,1)};
    const C accent=color[HandSchool];
    TArray<FCanvasUVTri> tris;
    constexpr int nx=8,ny=14;
    tris.Reserve(nx*ny*4);
    struct Node{FVector2D P,UV;C Tint;};
    auto tri=[&](const Node& a,const Node& b,const Node& c){
        auto& t=tris.AddDefaulted_GetRef();
        t.V0_Pos=a.P;t.V1_Pos=b.P;t.V2_Pos=c.P;
        t.V0_UV=a.UV;t.V1_UV=b.UV;t.V2_UV=c.UV;
        t.V0_Color=a.Tint;t.V1_Color=b.Tint;t.V2_Color=c.Tint;
    };
    for(int side=0;side<2;side++){
        const auto& pose=InkWrist[side];
        Node rows[2][nx+1];
        for(int j=0;j<=ny;j++){
            auto* row=rows[j&1];
            const float v=float(j)/ny;
            const float halo=pose.Glow*(1-FMath::SmoothStep(.14f,.95f,v));
            C ink=C(.82f,.85f,.92f)+accent*halo;ink.A=1.f;
            for(int i=0;i<=nx;i++){
                const float u=float(i)/nx;
                row[i]={pose.At(side,u,v,canvas->SizeX,canvas->SizeY,Reading()),FVector2D((u+side)*.5f,v),ink};
                if(i&&j){
                    auto* prev=rows[1-(j&1)];
                    tri(prev[i-1],prev[i],row[i-1]);tri(prev[i],row[i],row[i-1]);
                }
            }
        }
    }
    FCanvasTriangleItem artwork(tris,HandDye->GetResource());
    artwork.BlendMode=SE_BLEND_Translucent;canvas->DrawItem(artwork);
}
