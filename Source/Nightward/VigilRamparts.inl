// Local X points into the courtyard, local Y runs along the sill.
struct FWardLayer {
    FMesh* Mesh;
    int Site, Row;
};
TArray<FWardLayer> WardLayers;
FMesh* SummoningStones=nullptr;
int PortalSite=-1;

void BuildEntrances(const Night::Simulation& Game)
{
    const auto& P=Themes[Game.map];
    for(int I=0; I<Game.entryCount(); ++I){
        const auto Lane=Game.entry(I);
        const FVector At=Position(Lane.sill);
        FGeometry Frame;
        if(Lane.portal){
            Frame.Halo(Up*3,94,5,Violet);
            for(int K=0;K<8;++K)Frame.Gem(Radial(K*PI/4)*85+Up*12,6,12,Violet);
            PortalSite=I;SummoningStones=MeshAt(Frame,At);
            continue;
        }
        const FRotator Facing=Position(Lane.inward).Rotation();
        for(int Row=0;Row<3;++Row){
            for(int J=0;J<4;++J){
                const float Y=-103.5f+J*69;
                Frame.Box(FVector(0,Y,18+Row*37),FVector(Row==2?48:44,66,35),Row==2?P.Trim:P.Stone);
            }
        }
        // Recess the gallery into a stone passage. The open front exposes incoming undead.
        Frame.Box(FVector(-308,0,136),FVector(22,300,272),P.Dark);
        Frame.Box(FVector(-161,0,-5),FVector(321,277,9),P.Floor);
        for(int Side:{-1,1}){
            Frame.Box(FVector(-155,Side*147,85),FVector(310,18,170),P.Stone);
            Frame.Rod(FVector(-306,Side*146,180),FVector(-306,Side*146,276),17,13,P.Trim);
            const FVector Base(0,Side*154,0);
            Frame.Rod(Base,Base+Up*157,23,17,P.Dark,7);
            Frame.Gem(Base+Up*160,13,24,Frost);
            Frame.Rod(Base+Up*45,Base+Up*50,23,23,P.Trim);
        }
        MeshAt(Frame,At,true)->SetWorldRotation(Facing);
        for(int Row=0;Row<4;++Row){
            FGeometry Band;
            for(int J=0;J<6;++J){
                const float Y=-138.f+46*J;
                const FVector A(0,Y,0), B(0,Y+23,18), C(0,Y+46,0);
                Band.Rod(A,B,2.8f,2.8f,Frost,5);
                Band.Rod(B,C,2.8f,2.8f,Frost,5);
                Band.Rod(B,B+Up*14,1.7f,1.f,Jade,4);
            }
            auto* Mesh=MeshAt(Band,At+Up*(118+Row*34));
            Mesh->SetWorldRotation(Facing);
            Mesh->SetVisibility(false);
            WardLayers.Add({Mesh,I,Row});
        }
    }
}

void UpdateWardLayers(const Night::Simulation& Game)
{
    if(SummoningStones){
        SummoningStones->SetWorldLocation(Position(Game.entry(PortalSite).sill));
        const bool Active=Game.entryActive(PortalSite);
        if(SummoningStones->IsVisible()!=Active)SummoningStones->SetVisibility(Active);
    }
    for(const auto& Layer:WardLayers){
        const float Hp=Game.entryWards[Layer.Site].hp;
        const float Fill=Hp>0?Hp:Game.wardWork>0&&Game.wardSite()==Layer.Site?Game.wardWork:0.f;
        const bool Visible=Fill>Layer.Row*.25f;
        if(Layer.Mesh->IsVisible()!=Visible)Layer.Mesh->SetVisibility(Visible);
    }
}

void GuardianGate(FGeometry& G,float Half,int Theme)
{
    const auto& P=Themes[Theme];
    // The arch remains when the seal dissolves. Keep its teeth above the
    // doorway and face both sides of the wall, including the side approaches.
    const uint32 Bone=Theme==0?Gold:Theme==1?P.Trim:0xb6ac89;
    const uint32 Accent=Theme==0?Star:Theme==1?Flame:Jade;
    const uint32 Beam=Theme==2?0x423638:P.Dark;
    const FVector Crest=Up*(Theme==0?480:Theme==1?442:460);
    for(int Face:{-1,1}){
        const FVector Forward(Face,0,0);
        const FVector Brow=Crest+Forward*34;
        G.Rod(Crest,Brow+Forward*25,54,39,Bone,8);
        G.Rod(Brow-Up*15,Brow+Forward*61-Up*25,31,20,Bone,6);
        G.Box(Brow+Forward*31-Up*49,FVector(59,42,9),Bone);
        for(int Side:{-1,1}){
            const FVector Out(0,Side,0);
            const FVector Horn=Brow+Out*38+Up*24;
            const FVector Bend=Horn+Out*27+Up*22-Forward*10;
            G.Rod(Horn,Bend,16,11,Bone);
            G.Rod(Bend,Bend+Out*19+Up*46-Forward*16,11,0,Bone);
            G.Rod(Brow+Forward*25+Out*17+Up*6,Brow+Forward*13+Out*48+Up*24,9,4,Bone);
            G.Rod(Brow+Forward*29+Out*19,Brow+Forward*24+Out*37+Up*7,4,6,Accent,5);
            for(int I=0;I<3;I++){
                const FVector Tooth=Brow+Forward*(27+I*13)+Out*16-Up*32;
                G.Rod(Tooth,Tooth-Up*(I==2?19:13),4,0,Bone,5);
            }
        }
    }
    for(int Side:{-1,1}){
        const FVector Base(0,Side*(Half+48),0);
        const FVector Crown=Base+Up*285;
        const FVector Shoulder=Base+FVector(0,-Side*65,91)+Up*285;
        G.Rod(Base,Crown,47,32,Beam,7);
        G.Rod(Crown,Shoulder,32,26,Beam);
        G.Rod(Shoulder,Crest,26,34,Beam);
        G.Rod(Shoulder+Up*25,Crest+Up*32,7,10,Bone,6);
        for(int K=1;K<=3;K++){
            const FVector Fang=FMath::Lerp(Shoulder,Crest,K*.23f)-Up*18;
            G.Rod(Fang,Fang+FVector(0,-Side*12,-43-6*K),13,0,Bone,6);
        }
        for(int J=0;J<3;++J){
            const FVector Collar=Base+Up*(32+95*J);
            G.Rod(Collar,Collar+Up*12,46-J*3,44-J*3,Theme==0?Gold:P.Trim,8);
        }
        for(int Face:{-1,1}){
            const FVector Front=Base+FVector(Face*52,0,0);
            if(Theme==0){
                // A pair of fluted gold torch cups flanks Giltmaw's vault.
                const FVector Cup=Front+Up*191;
                G.Rod(Base+Up*130,Cup,12,10,Gold);
                G.Rod(Cup,Cup+Up*24,12,32,Gold,9);
                for(int J=-1;J<=1;J++){
                    const FVector Wick=Cup+FVector(0,J*15,23);
                    G.Rod(Wick,Wick+FVector(Face*6,-J*5,J?38:62),10,0,J?Flame:Star,5);
                }
                G.Gem(Front+Up*104,13,33,Star);
            }else if(Theme==1){
                G.Box(Front+Up*129,FVector(24,64,146),P.Dark);
                for(int J=0;J<5;++J)
                    G.Box(Front+FVector(Face*12,0,77+J*25),FVector(5,48,10),Flame);
            }else{
                // Petrified claws cradle a glowing egg above each root.
                G.Rod(Front+Up*19,Front+Up*38,34,27,Beam);
                DragonOval(G,Front+Up*71,FVector(22,22,35),Bone,true);
                G.Gem(Front+FVector(Face*21,0,71),5,19,Jade);
                for(int J:{-1,1})G.Rod(Front+FVector(0,J*26,33),Front+FVector(Face*15,J*18,87),8,0,Beam);
            }
        }
        if(Theme==0){
            G.Rod(Crown,Crown+Up*89,30,1,Gold,5);
            G.Rod(Crown,Crown+FVector(0,-Side*52,55),19,1,0xebcc8a,5);
        }else if(Theme==1){
            const FVector Tip=Crown+FVector(0,Side*27,154);
            G.Rod(Crown,Tip,21,10,P.Trim,8);
            for(int J=0;J<4;J++){
                const FVector Coil=FMath::Lerp(Crown,Tip,.14f+.18f*J);
                G.Rod(Coil,Coil+Up*9,31-J*3,31-J*3,P.Dark,8);
            }
            G.Gem(Tip,16,31,Frost);
            const FVector Arc=Tip+FVector(0,-Side*82,25);
            const FVector Fork=Arc+FVector(0,Side*19,-31);
            G.Rod(Tip,Arc,3,4,Frost,4);
            G.Rod(Arc,Fork,4,3,Frost,4);
            G.Rod(Fork,Shoulder,3,1,Frost,4);
        }else{
            for(int J=0;J<3;++J){
                const FVector Fork=Crown+FVector(J*11,-Side*(14+J*27),J*22);
                G.Rod(Base+Up*(155+J*25),Fork,16,8,Beam);
                G.Rod(Fork,Fork+FVector(-12,-Side*14,57),8,1,Bone);
            }
            LeafSpray(G,Shoulder+Up*38,106,76,0,Side*.8f);
            G.Gem(Shoulder-Up*49,14,41,Jade);
        }
    }
}
