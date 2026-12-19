// Local overlay on a live world. Never call Demonstrate or Start when
// navigating the field guide, since both replace the active simulation.
bool InGamePanel=false,InvertStickY=false,InvertStickX=false,SuppressSpellInput=false;
bool DirectControls=false,DirectBook=false,RestartingLevel=false;
int StickSpeed=4,Dragging=0;
void ClosePanel(){
    InGamePanel=Paused=false;
    SuppressSpellInput=true;
    Go(Screen::Home,Endless);
}
void OpenPanel(){
    ResetButtons();
    if(!PartyPlaying)for(int i=0;i<G.localPlayers;i++)G.player(i).cancelCharge();
    RestartingLevel=false;
    DirectControls=DirectBook=false;
    InGamePanel=true;Paused=!PartyPlaying;
    PartyEdges=0;PartyCast=-1;
    Go(Screen::Vigil,ResumeRun);
}
bool PanelAction(int Id){
    if(!InGamePanel)return false;
    if(Id==Controls)DirectControls=Page==Screen::Vigil;
    if(Id==ResumeRun){ClosePanel();return true;}
    if(Id==RestartRun&&G.adventure&&!PartyPlaying){
        RestartingLevel=true;Go(Screen::ExitCheck,Back);return true;
    }
    if(Id==ConfirmRestart&&RestartingLevel&&G.adventure&&!PartyPlaying&&Page==Screen::ExitCheck){
        ClosePanel();FollowPortal=false;Start();return true;
    }
    if(Id==QuitRun){RestartingLevel=false;Go(Screen::ExitCheck,Back);return true;}
    if(Id==EndRun&&PartyPlaying&&Waiting.Enabled&&Waiting.Lead()){
        RoomSend(TEXT("end"));ClosePanel();return true;
    }
    if(Id==EndRun){Test=0;ClosePanel();ReturnHome();return true;}
    if(Id==Book){
        PreviewHero=G.party[Seat].type;Spell=Slot;
        Go(Screen::Book,ChooseSpell+Spell);return true;
    }
    if(Id>=ChooseHero&&Id<ChooseHero+4){
        PreviewHero=Id-ChooseHero;Spell=0;return true;
    }
    if(Id>=ChooseSpell&&Id<ChooseSpell+10){Spell=Id-ChooseSpell;return true;}
    if(Id==EquipSpell){
        for(int i=0;i<(SharedRun()?2:1);i++){
            int viewer=SharedRun()?i:Seat;
            if(PreviewHero==G.party[viewer].type&&Spell>=2&&(G.player(viewer).learned&(1<<Spell))){
                if(SharedRun())CouchSlots[viewer]=Spell;
                if(viewer==Seat)Slot=Spell;
            }
        }
        if(DirectBook)ClosePanel();else Go(Screen::Vigil,ResumeRun);
        return true;
    }
    if(Id!=Back)return false;
    if(Page==Screen::Vigil||(DirectBook&&Page==Screen::Book))ClosePanel();
    else if(Page==Screen::LensOptions)Go(Screen::Settings,OpenLens);
    else if(Page==Screen::ExitCheck)Go(Screen::Vigil,RestartingLevel?RestartRun:QuitRun);
    else if(Page==Screen::Settings||Page==Screen::Guides)
        Go(Screen::Vigil,Page==Screen::Settings?Settings:Guides);
    else if(Page==Screen::Controls)Go(DirectControls?Screen::Vigil:Screen::Settings,Controls);
    else Go(Screen::Guides,Page==Screen::Book?Book:Shards);
    return true;
}
int Boom=10,Rumble=5,Damping=5,Blur=2;
bool DynamicField=true,ExecutionView=true,LeftRig=false,Framing=true;
bool IsScale(int Id)const{return (Id>=DistanceScale&&Id<=BlurScale)||Id==MouseScale||Id==PadScale||Id==VolumeScale;}
int ScaleValue(int Id)const{
    if(Id==DistanceScale)return Boom;
    if(Id==ShakeScale)return Rumble;
    if(Id==SmoothingScale)return Damping;
    if(Id==BlurScale)return Blur;
    if(Id==MouseScale)return FMath::RoundToInt(MouseGain/.065f);
    return Id==PadScale?StickSpeed:Volume;
}
int ScaleMin(int Id)const{return Id==DistanceScale?6:(Id==MouseScale||Id==PadScale)?1:0;}
int ScaleMax(int Id)const{return Id==DistanceScale?15:Id==MouseScale?24:Id==PadScale?12:10;}
void AdjustScale(int Id,int Value){
    Value=FMath::Clamp(Value,ScaleMin(Id),ScaleMax(Id));
    if(Value==ScaleValue(Id))return;
    if(Id==MouseScale)MouseGain=.065f*Value;
    else if(Id==PadScale)StickSpeed=Value;
    else if(Id==DistanceScale)Boom=Value;
    else if(Id==ShakeScale)Rumble=Value;
    else if(Id==SmoothingScale)Damping=Value;
    else if(Id==BlurScale)Blur=Value;
    else Volume=Value;
    Preferences(true);
}
static constexpr float TrackLeft=234,TrackRight=98;
void DragScale(const Hit& B,float MouseX){
    const float U=FMath::Clamp((MouseX-B.X-TrackLeft)/(B.W-TrackLeft-TrackRight),0.f,1.f);
    AdjustScale(B.Id,ScaleMin(B.Id)+FMath::RoundToInt(U*(ScaleMax(B.Id)-ScaleMin(B.Id))));
}
float StickLook(float AxisValue,bool Inverted)const{
    return AxisValue*StickSpeed*.25f*(Inverted?-1.f:1.f);
}
