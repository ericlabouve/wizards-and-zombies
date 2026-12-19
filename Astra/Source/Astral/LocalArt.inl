// Player-authored geometry is data only. Compile the browser's joint space
// once per local design. One shared section submits all active poses.
Surface DivineArt;
struct FLocalDesign {
    using Row=TArray<TSharedPtr<FJsonValue>>;
    struct Key {float P[8]={0,0,0,0,0,0,0,1};};
    struct Joint {
        int Parent=-1,Tier=0,First=0,Rows=0,Cols=0;
        FVector Offset,Angles;
        FString Motion;
        float Amount=0,Hz=0,Phase=0;
        TArray<Key> Keys;
        FTransform Pose;
        float Growth=1;
        Key Sample(float seconds)const{
            if(Keys.IsEmpty())return {};
            if(seconds<=Keys[0].P[0])return Keys[0];
            if(seconds>=Keys.Last().P[0])return Keys.Last();
            int i=0,b=Keys.Num()-1;
            while(b-i>1){
                const int mid=(b+i)/2;
                if(seconds>Keys[mid].P[0])i=mid;else b=mid;
            }
            // Shape-preserving Hermite interpolation matches createdArt.js.
            const float dt=FMath::Max(.0001f,Keys[b].P[0]-Keys[i].P[0]);
            const float t=(seconds-Keys[i].P[0])/dt,u=1-t;
            Key frame;
            for(int j=1;j<8;j++){
                auto slope=[&](int k){return (Keys[k+1].P[j]-Keys[k].P[j])/FMath::Max(.0001f,Keys[k+1].P[0]-Keys[k].P[0]);};
                auto tangent=[&](int k){
                    if(!k||k+1>=Keys.Num())return 0.f;
                    const float m=slope(k-1),n=slope(k);
                    return m*n>0?2*m*n/(m+n):0.f;
                };
                frame.P[j]=Keys[i].P[j]*u*u*(1+2*t)+Keys[b].P[j]*t*t*(1+2*u)+dt*t*u*(u*tangent(i)-t*tangent(b));
            }
            return frame;
        }
    };
    struct Point {FVector Pt,N;FLinearColor Dye;};
    TArray<Joint> Bones;
    TArray<Point> Points;
    TWeakPtr<FJsonObject> Source;
    float Period=0;
    static float Number(const Row& r,int i){
        double d=0;
        return r.IsValidIndex(i)&&r[i]&&r[i]->TryGetNumber(d)&&FMath::IsFinite(d)?float(FMath::Clamp(d,-4096.,4096.)):0.f;
    }
    static const Row& Array(const TSharedPtr<FJsonValue>& v){
        static const Row Empty;
        const Row* a=nullptr;
        return v&&v->TryGetArray(a)?*a:Empty;
    }
    static const Row& Field(const FJsonObject& object,const TCHAR* name){
        static const Row Empty;
        const Row* a=nullptr;
        return object.TryGetArrayField(name,a)?*a:Empty;
    }
    static FVector Convert(FVector xyz){return {xyz.Z,-xyz.X,xyz.Y};}
    void Compile(const TSharedPtr<FJsonObject>& entry){
        Source=entry;
        Bones.Reset();Points.Reset();Period=0;
        const TSharedPtr<FJsonObject>* obj=nullptr;
        if(!entry->TryGetObjectField(TEXT("art"),obj)||!obj||!obj->IsValid())return;
        const auto& art=**obj;
        double loop=0;
        if(art.TryGetNumberField(TEXT("loop"),loop)&&loop>=.1&&loop<=120)Period=float(loop);
        TArray<FLinearColor> colors;
        for(auto& c:Field(art,TEXT("palette"))){
            if(colors.Num()>=4096)break;
            colors.Add(FLinearColor::FromSRGBColor(FColor::FromHex(c->AsString())));
        }
        const auto& profiles=Field(art,TEXT("profiles"));
        const auto& parts=Field(art,TEXT("parts"));
        const int lod=parts.Num()>320?8:parts.Num()>125?12:16;
        for(auto& part:parts){
            if(Bones.Num()>=4096||Points.Num()>150000)break;
            const auto& r=Array(part);
            if(r.Num()<9)break;
            const int parent=int(Number(r,0));
            if(parent< -1||parent>=Bones.Num())break;
            Joint& joint=Bones.AddDefaulted_GetRef();
            joint.Parent=parent;
            joint.Offset=FVector(Number(r,3),Number(r,4),Number(r,5));
            joint.Angles=FVector(Number(r,9),Number(r,10),Number(r,11));
            if(r.Num()>=16){
                joint.Motion=r[12]->AsString();joint.Amount=Number(r,13);
                joint.Hz=Number(r,14)*2*PI;joint.Phase=Number(r,15)*PI/180;
            }
            const FString kind=r[1]->AsString();
            if(kind==TEXT("joint"))continue;
            const FVector dim(Number(r,6),Number(r,7),Number(r,8));
            const int color=int(Number(r,2));
            if(dim.GetMin()<=0||!colors.IsValidIndex(color))continue;
            const Row* skin=nullptr;
            int width=0;
            for(auto& tile:Field(art,TEXT("skins"))){
                const auto& spec=Array(tile);
                if(spec.Num()==3&&int(Number(spec,0))==color){
                    width=int(Number(spec,1));skin=&Array(spec[2]);break;
                }
            }
            const bool torus=kind==TEXT("ring"),star=kind==TEXT("star"),wing=kind==TEXT("wing");
            const bool box=kind==TEXT("box"),blade=kind==TEXT("blade"),crystal=kind==TEXT("crystal");
            const bool cone=kind==TEXT("cone"),cylinder=kind==TEXT("cylinder"),flame=kind==TEXT("flame");
            const int section=kind.StartsWith(TEXT("profile"))?FCString::Atoi(*kind.Mid(7)):-1;
            const Row* profile=profiles.IsValidIndex(section)?&Array(profiles[section]):nullptr;
            if(profile&&(profile->Num()<2||profile->Num()>12))continue;
            const int slices=torus?lod*2:star?10:wing?13:box?8:blade?4:crystal?7:lod;
            const int bands=profile?profile->Num()+1:torus?8:box||wing||star?5:cone||cylinder||blade||crystal?3:lod*3/4;
            joint.First=Points.Num();joint.Rows=bands+1;joint.Cols=slices+1;
            FBox bounds(ForceInit);
            for(int k=0;k<=bands;k++)for(int j=0;j<=slices;j++){
                const float u=float(j)/slices,v=float(k)/bands;
                const float a=2*PI*u,x=FMath::Cos(a),z=FMath::Sin(a);
                FVector p;
                if(profile){
                    const auto& row=Array((*profile)[FMath::Clamp(k-1,0,bands-2)]);
                    p=FVector(Number(row,1)+(k&&k<bands?Number(row,3)*x:0),Number(row,0),Number(row,2)+(k&&k<bands?Number(row,4)*z:0));
                }else if(torus){
                    const float b=v*2*PI,rad=.45f+.05f*FMath::Cos(b);
                    p=FVector(rad*x,rad*z,-.05f*FMath::Sin(b));
                }else if(box||star||wing){
                    const float bevel[]={0,.87f,1,1,.87f,0};
                    const float depth[]={-.5f,-.5f,-.36f,.36f,.5f,.5f};
                    const float f=bevel[k];
                    if(star){
                        float rad=j%2?.229f:.5f;p=FVector(z*rad*f,x*rad*f,depth[k]);
                    }else if(wing){
                        constexpr float outline[][2]={{0,-.08f},{.13f,-.25f},{.27f,-.36f},{.48f,-.43f},{.74f,-.45f},{1,-.4f},{.74f,.03f},{.83f,-.01f},{.52f,.27f},{.59f,.25f},{.25f,.46f},{.29f,.4f},{0,.23f}};
                        const auto& xy=outline[(13-j)%13];
                        p=FVector((xy[0]-.32f)*f+.32f,depth[k],-xy[1]*f);
                    }else p=FVector(FMath::Clamp(x*1.26f,-1.f,1.f)*f,depth[k],FMath::Clamp(z*1.26f,-1.f,1.f)*f);
                }else if(blade||crystal||cone||cylinder){
                    const float rad=blade?(k==1?.4f:k==2?.23f:0.f):crystal?(k==1?.46f:k==2?.5f:0.f):
                        k==1||(k==2&&cylinder)?.5f:0.f;
                    float y=blade?(k==1?-.42f:k==2?.27f:v-.5f):crystal?(k==1?-.2f:k==2?.15f:v-.5f):k<2?-.5f:.5f;
                    p=FVector(rad*x,y,rad*z);
                }else{
                    const float y=-.5f*FMath::Cos(PI*v),w=y+.5f;
                    const float rad=.5f*FMath::Sin(PI*v)*(flame?1.25f-1.19f*w:1);
                    p=FVector(rad*x+(flame?.16f*w*FMath::Sin(7*w):0),y,rad*z);
                }
                bounds+=p;
                int tone=color;
                if(skin&&width>0&&skin->Num()>=width){
                    int pixel=FMath::RoundToInt((1-v)*(skin->Num()/width-1))*width+FMath::RoundToInt(u*(width-1));
                    int value=int(Number(*skin,pixel));
                    if(colors.IsValidIndex(value))tone=value;
                }
                Points.Add(Point{p,FVector::ZeroVector,colors[tone]});
            }
            const FVector size=bounds.GetSize().ComponentMax(FVector(.001));
            for(int i=joint.First;i<Points.Num();i++){
                FVector unit=(Points[i].Pt-bounds.GetCenter())/size;
                if(wing)unit.X+=.5;
                Points[i].Pt=Convert(unit*dim);
                Points[i].Dye*=float(.94+.32*unit.Y+(flame||star||torus?.33:0));
                Points[i].Dye.A=1;
            }
            for(int k=0;k<=bands;k++)for(int j=0;j<=slices;j++){
                auto pt=[&](int y,int xIndex){return Points[joint.First+FMath::Clamp(y,0,bands)*(slices+1)+(xIndex+slices)%slices].Pt;};
                auto& item=Points[joint.First+k*(slices+1)+j];
                item.N=FVector::CrossProduct(pt(k,j+1)-pt(k,j-1),pt(k+1,j)-pt(k-1,j)).GetSafeNormal();
                if(item.N.IsNearlyZero())item.N=k?FVector::UpVector:-FVector::UpVector;
            }
        }
        for(auto& v:Field(art,TEXT("layers"))){
            const auto& r=Array(v);
            int i=int(Number(r,0));if(Bones.IsValidIndex(i))Bones[i].Tier=int(Number(r,1));
        }
        for(auto& v:Field(art,TEXT("tracks"))){
            const auto& track=Array(v);
            const int i=int(Number(track,0));
            if(track.Num()!=2||!Bones.IsValidIndex(i))continue;
            for(auto& key:Array(track[1])){
                auto& frame=Bones[i].Keys.AddDefaulted_GetRef();
                for(int j=0;j<8;j++)frame.P[j]=Number(Array(key),j);
            }
        }
    }
};
TMap<int,FLocalDesign> DivineRigs;
void DrawLocalSpells(){
    using Op=Sim::CreationStep;
    int active=0;
    // Never evict another active summon and recompile it every frame.
    if(DivineRigs.Num()>=8){
        TSet<int> alive;
        for(int i=0;i<Sim::CastSlots;i++)if(G.calls[i].code>=Sim::FirstCreation)alive.Add(G.creations[i].program.art);
        for(auto it=DivineRigs.CreateIterator();it;++it)if(!alive.Contains(it.Key()))it.RemoveCurrent();
    }
    for(int slot=0;slot<Sim::CastSlots;slot++){
        const auto& summon=G.calls[slot];
        if(summon.code<Sim::FirstCreation||summon.life<=0)continue;
        auto entry=LocalSpellArt(slot);
        if(!entry)continue;
        const auto& spell=G.creations[slot];
        const auto& program=spell.program;
        if(++active>24||DivineArt.Points.Num()>=180000||
           (DivineRigs.Num()>=24&&!DivineRigs.Contains(program.art))){
            Put("LD6",Pos(summon.position,.48f),FRotator(0,Time*45,0),FVector(.24));continue;
        }
        auto& rig=DivineRigs.FindOrAdd(program.art);
        if(rig.Source.Pin()!=entry)rig.Compile(entry);
        const float elapsed=FMath::Max(0.f,program.duration-summon.life);
        float age=elapsed*LocalSpellTempo(slot);
        if(rig.Period>0)age=FMath::Fmod(age,rig.Period);
        const float flash=FMath::Clamp(summon.flash/.3f,0.f,1.f);
        const float bloom=FMath::SmoothStep(0.f,.27f,elapsed)*FMath::SmoothStep(0.f,.27f,summon.life);
        const float scale=LocalSpellScale(slot)*bloom;
        bool flight=false;
        for(int step=0;step<program.count;step++)if(program.steps[step].op==Op::Fly)flight=true;
        const FVector anchor=Pos(summon.position,flight?1+.23f*FMath::Sin(age*3.6f):0);
        if(DivineArt.Points.Num()+rig.Points.Num()>180000){
            Put("LD6",anchor+FVector(0,0,.48),FRotator(0,age*45,0),FVector(.34*scale));continue;
        }
        const int FirstVertex=DivineArt.Points.Num();
        const FTransform base(FRotator(0,Yaw(summon.dir),0),anchor,FVector(scale));
        for(auto& bone:rig.Bones){
            auto frame=bone.Sample(age);
            FVector p=bone.Offset+FVector(frame.P[1],frame.P[2],frame.P[3]);
            FVector r=bone.Angles+FVector(frame.P[4],frame.P[5],frame.P[6]);
            const float wave=bone.Amount*FMath::Sin(age*bone.Hz+bone.Phase);
            if(bone.Motion==TEXT("bob"))p.Y+=wave;
            else if(bone.Motion==TEXT("strike"))p.Z+=bone.Amount*flash;
            else if(bone.Motion==TEXT("pitch"))r.X+=wave;
            else if(bone.Motion==TEXT("yaw"))r.Y+=wave;
            else if(bone.Motion==TEXT("roll"))r.Z+=wave;
            else if(bone.Motion==TEXT("spin"))r.Y+=age*bone.Amount+bone.Phase*180.f/PI;
            r*=PI/180.;
            FQuat rotation=FQuat(FVector::RightVector,r.X)*FQuat(FVector::UpVector,-r.Y)*FQuat(FVector::ForwardVector,-r.Z);
            auto* parent=bone.Parent<0?nullptr:&rig.Bones[bone.Parent];
            const float inherited=parent?parent->Growth:1.f;
            bone.Growth=bone.Tier>program.mana?0.f:FMath::Clamp(frame.P[7]*inherited,0.f,4.f);
            if(bone.Growth<.0001f){bone.Growth=0;continue;}
            const float growth=bone.Growth/inherited;
            bone.Pose=FTransform(rotation,FLocalDesign::Convert(p),FVector(growth))*(parent?parent->Pose:base);
            const double pulse=bone.Motion==TEXT("pulse")?FMath::Max(.05f,1+wave):1.;
            for(int k=0;k<bone.Rows;k++){
                for(int j=0;j<bone.Cols;j++){
                    const auto& v=rig.Points[bone.First+k*bone.Cols+j];
                    DivineArt.Vertex(bone.Pose.TransformPosition(v.Pt*pulse),v.Dye,bone.Pose.TransformVectorNoScale(v.N));
                }
                if(k)DivineArt.Row(bone.Cols);
            }
        }
        if(PartyMagicTrial&&G.online&&program.art>=1&&program.art<=3&&DivineArt.Points.Num()>FirstVertex&&scale>0)
            PartyTrialDrawn|=1<<(program.art-1);
        const int hue=G.party[spell.owner].type;
        if(elapsed<.65f)Band(Pos(summon.position,.1f),(.45f+elapsed)*scale,hue);
        if(spell.index>=0&&spell.index<program.count){
            const auto& step=program.steps[spell.index];
            if(step.op==Op::Barrier||step.op==Op::Reflect){
                const float radius=step.op==Op::Reflect?1.75f:step.radius;
                Band(anchor+FVector(0,0,.13),radius,hue);
                for(int i=0;i<10;i++){
                    const V dir=Forward(i*36+age*15);
                    FVector prev=anchor+FVector(-dir.z,dir.x,0)*radius;
                    for(int k=1;k<=8;k++){
                        const float t=k*PI/16.f;
                        const FVector end=anchor+FVector(-dir.z,dir.x,0)*(radius*FMath::Cos(t))+
                            FVector(0,0,FMath::Max(2.4f,radius*.65f)*FMath::Sin(t));
                        Ray(prev,end,hue,.36f);prev=end;
                    }
                }
            }
            if(flash>.01f&&(step.op==Op::StrikeTarget||step.op==Op::Chain))
                Ray(anchor+FVector(0,0,.87),Pos(spell.target,1.1f),hue,flash*2);
        }
    }
    if(InGallery()&&DivineArt.Points.Num()){
        // Bound the actual deformed mesh, including high-tier layers.
        const FBox bounds(DivineArt.Points.GetData(),DivineArt.Points.Num());
        VaultExtent+=bounds.Min*.01;VaultExtent+=bounds.Max*.01;
    }
    DivineArt.Commit();
}
