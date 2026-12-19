// The launcher exports only accepted art and level-resolved programs. The
// range uses its own training simulation. Browsing never enables solo spells.
static constexpr int VaultPageSize=6;
int VaultReturn=0;
// Keep a running envelope rather than tracking individual pulses of light.
// Only the preview camera changes. Hit positions and spell scale stay intact.
FBox VaultExtent{ForceInit};
void FrameVault(FVector& eye,FRotator& rot,float fov)const{
    if(!VaultExtent.IsValid)return;
    const FVector mid=VaultExtent.GetCenter();
    const float reach=FMath::Clamp(float(VaultExtent.GetExtent().Y),1.55f,6.5f);
    const float tall=FMath::Clamp(float(VaultExtent.Max.Z),2.15f,12.f);
    const float side=FMath::Clamp(float(mid.Y),-2.f,2.f);
    const float forward=FMath::Clamp(float(mid.X),-2.7f,1.5f);
    const bool hands=LiveFirst();
    const FVector look(forward,side,tall*.48);
    const float spread=FMath::Tan(FMath::DegreesToRadians(fov*.5f));
    const float distance=FMath::Max(reach/.36f,tall*1.28f)/spread;
    const float needed=FMath::Max(hands?3.6f:9.9f,distance+(hands?.45f:2.f));
    eye=FVector(FMath::Min(-4.0,look.X-needed),hands?0:-2.35,hands?1.67:4.55+.22*(tall-2.15));
    rot=(look-eye).Rotation();
}
#include "WorkshopPanel.inl"
bool VaultAction(int id){
    if(id==OpenVault){
        WorkshopOpen=false;WorkshopPoll=0;ShowVault=true;VaultReturn=Spell;Spell=0;
        Demonstrate();
        if((!QA()||Preview.StartsWith(TEXT("vault")))&&LocalSpells.IsEmpty())LoadLocalSpells();
        Selected=LocalSpells.IsEmpty()?Back:PickCreation+LocalIndex;
        return true;
    }
    if(!InGallery())return false;
    if(StudioAction(id))return true;
    if(id==Back){
        ShowVault=false;Spell=VaultReturn;Selected=OpenVault;
        Note.Reset();Demonstrate();return true;
    }
    if(id==GodLimit){LimitTier=(LimitTier+1)%10;Preferences(true);return true;}
    if(id==SetInGame){
        SoloGod=!SoloGod;Preferences(true);return true;
    }
    const int count=LocalSpells.Num();
    if(!count)return false;
    if(id==RankUp||id==RankDown){
        GalleryRank=(GalleryRank+(id==RankUp?1:9))%10;
    }else if(id==NextCreation||id==PrevCreation){
        const int pages=(count+VaultPageSize-1)/VaultPageSize;
        const int page=LocalIndex/VaultPageSize;
        LocalIndex=((page+pages+(id==NextCreation?1:-1))%pages)*VaultPageSize;
    }else if(LocalSpells.IsValidIndex(id-PickCreation)){
        LocalIndex=id-PickCreation;
    }else return false;
    if(LocalSpells.IsValidIndex(id-PickCreation))SaveEquipped();
    Note.Reset();Demonstrate();return true;
}
template<class TT,class TR,class TB,class TK>
void DrawVault(float x,float y,float w,TT& text,TR& rect,TB& button,TK& key){
    const FLinearColor gold(1,.68,.30),ice(.32,.87,1),ink(.91,.94,1),fog(.60,.73,.80);
    if(WorkshopOpen){DrawStudio(x,y,w,text,rect,button,key);return;}
    const int n=LocalSpells.Num();
    button(EnterStudio,x+258,y+158,148,42,TEXT("Workshop"));
    button(Back,x,y+619,176,55,TEXT("Spellbook"));
    button(GodLimit,x+187,y+619,w-417,55,LimitTier==9?FString(TEXT("Mana  ·  Auto")):FString::Printf(TEXT("Cap  ·  %d mana"),10*(LimitTier+1)));
    button(SetInGame,x+w-219,y+619,219,55,SoloGod?TEXT("In game  ·  On"):TEXT("In game  ·  Off"),SoloGod);
    if(!LocalSpells.IsValidIndex(LocalIndex)){
        text(x,y+242,TEXT("No saved spells"),27,gold,true);
        text(x,y+305,TEXT("Open Workshop to create a spell."),23,ink);
        text(x,y+346,TEXT("You can preview it here as soon as it’s ready."),22,fog);
        return;
    }
    const int rank=GalleryRank;
    const float cy=y+179;
    button(RankDown,x,cy-21,46,42,TEXT("−"));
    button(RankUp,x+201,cy-21,46,42,TEXT("+"));
    text(x+123,cy,FString::Printf(TEXT("Level %d"),2*rank+1),21,ice,true,true);
    const auto& selected=LocalSpells[LocalIndex];
    const auto& tape=selected.Tiers[rank];
    const int pages=(n+VaultPageSize-1)/VaultPageSize;
    const int page=LocalIndex/VaultPageSize;
    const float start=y+245;
    if(pages>1){
        button(PrevCreation,x+w-203,cy-21,46,42,TEXT("‹"));
        text(x+w-101,cy,FString::Printf(TEXT("%d / %d"),page+1,pages),20,ink,false,true);
        button(NextCreation,x+w-46,cy-21,46,42,TEXT("›"));
    }else text(x+w-80,cy,TEXT("SAVED SPELLS"),17,fog,false,true);
    auto col=[&](float dx,const TCHAR* title){text(x+dx,y+225,title,16,gold,false,true);};
    text(x+10,y+225,TEXT("SPELL"),16,gold);
    text(x+225,y+225,TEXT("CATEGORY"),16,gold);
    col(391,TEXT("MANA"));col(473,TEXT("COOLDOWN"));col(563,TEXT("NOTICE"));
    for(int i=0;i<VaultPageSize&&page*VaultPageSize+i<n;i++){
        const int j=page*VaultPageSize+i;
        const auto& spell=LocalSpells[j];
        const float top=start+i*35;
        key(PickCreation+j,x,top,w,32,false,j==LocalIndex,gold);
        text(x+10,top+16,spell.Name,19,j==LocalIndex?gold:ink,false,false,206);
        text(x+225,top+16,spell.Roles[rank].IsEmpty()?TEXT("Custom"):spell.Roles[rank],18,fog,false,false,136);
        text(x+391,top+16,FString::FromInt(spell.Tiers[rank].mana),18,ice,false,true);
        text(x+473,top+16,TEXT("None"),18,fog,false,true);
        text(x+563,top+16,spell.Notice?TEXT("Yes"):TEXT("No"),18,spell.Notice?gold:fog,false,true);
    }
    const float line=y+471;
    rect(x,line,w,1,FLinearColor(.46,.35,.22));
    text(x,line+22,selected.Name,22,gold,true,false,w);
    const float dps=selected.Damage[rank]/FMath::Max(.1f,tape.duration);
    FString stats=FString::Printf(TEXT("%.1f s    ·    %.1f DPS    ·    %.1f m reach    ·    %d HP    ·    %d mana"),tape.duration,dps,selected.Radius[rank],tape.health,tape.mana);
    text(x,line+55,stats,20,ink,false,false,w);
    const FString source=selected.Model.IsEmpty()?TEXT("Local spell"):selected.Model+TEXT("  ·  ")+selected.Effort;
    text(x,line+85,source,19,fog,false,false,w*.56f);
    text(x+w*.59f,line+85,FString::Printf(TEXT("Power     %d / %d"),tape.mana,selected.Tiers[9].mana),19,gold,false,false,w*.41f);
    rect(x+w*.59f,line+101,w*.41f,5,FLinearColor(.052,.081,.12));
    rect(x+w*.59f,line+101,w*.41f*tape.mana/FMath::Max(1,selected.Tiers[9].mana),5,gold);
    text(x,line+118,Note.IsEmpty()?TEXT("DPS assumes every hit lands on one target."):Note,17,fog,false,false,w);
}
