#include "FeatureFields.inl"
#include "FeatureStore.inl"
FFeatureFields IdeaTags;
int IdeaCursor=0;
TCHAR IdeaHigh=0;
bool FeatureOwner=false,FeatureHosted=false;
#include "FeatureSession.inl"

void OpenIdea(){
    Go(Screen::Request,IdeaField);
    IdeaHigh=0;IdeaCursor=Idea.Len();
    BeginFeatureSession();
}
void IdeaSaved(){
    Idea.Reset();IdeaCursor=0;IdeaHigh=0;IdeaTags={};Editing=0;
    Note=FeatureHosted?TEXT("Thank you. Your request was submitted."):TEXT("Saved on this Mac. Use Export all to share.");
}
void IdeaExported(bool OK){
    Note=OK?TEXT("Exported all requests to Saved/nightward-requests.json."):TEXT("Could not export requests. Check storage and try again.");
}
void SubmitIdea(){
    if(Idea.TrimStartAndEnd().IsEmpty()){
        Note=TEXT("Please describe your idea.");Editing=Selected=IdeaField;return;
    }
    FString Body;
    if(!FJsonSerializer::Serialize(FFeatureStore::Item(Idea,IdeaTags),TJsonWriterFactory<>::Create(&Body))){
        Note=TEXT("Could not prepare this request. Your draft is still here.");return;
    }
    if(FeatureHosted)FeaturePost(EFeaturePost::Submit,Body);
    else if(FFeatureStore::Save(Body))IdeaSaved();
    else Note=TEXT("Save failed. Your draft is still here.");
}
bool IdeaAction(int Id){
    if(Id==Back)return false;
    if(FeatureBusy())return true;
    Editing=0;IdeaHigh=0;Note.Reset();
    if(Id==IdeaField)Editing=IdeaField;
    else if(Id>=IdeaMode&&Id<IdeaMode+3)IdeaTags.SelectMode(Id-IdeaMode);
    else if(Id>=IdeaWizard&&Id<IdeaWizard+4)IdeaTags.Wizard[Id-IdeaWizard]^=true;
    else if(Id>=IdeaLevel&&Id<IdeaLevel+8&&IdeaTags.Visible(Id-IdeaLevel))IdeaTags.Level[Id-IdeaLevel]^=true;
    else if(Id==SaveIdea)SubmitIdea();
    else if(Id==ExportIdeas){
        if(!FeatureHosted)IdeaExported(FFeatureStore::LocalExport());
        else if(FeatureOwner)FeaturePost(EFeaturePost::Export);
    }
    return true;
}
bool IdeaChar(TCHAR Ch){
    if(FFeatureFields::High(Ch)){IdeaHigh=Ch;return true;}
    const TCHAR High=IdeaHigh;IdeaHigh=0;
    if(Ch==8){
        const int Before=FFeatureFields::Previous(*Idea,IdeaCursor);
        if(Before!=IdeaCursor)Idea.RemoveAt(Before,IdeaCursor-Before);
        IdeaCursor=Before;Note.Reset();
    }else if((Ch>=32&&Ch!=127)||Ch=='\n'){
        const bool Pair=FFeatureFields::Low(Ch);
        if(Pair&&!High)return true;
        if(Idea.Len()+(Pair?2:1)>FFeatureFields::Limit){Note=TEXT("Character limit reached.");return true;}
        if(Pair)Idea.InsertAt(IdeaCursor++,High);
        Idea.InsertAt(IdeaCursor++,Ch);Note.Reset();
    }
    return true;
}
bool EditIdea(){
    const bool Mod=Down(EKeys::LeftCommand)||Down(EKeys::RightCommand)||Down(EKeys::LeftControl)||Down(EKeys::RightControl);
    if(Mod&&Tap(EKeys::V)){
        FString Clip;FPlatformApplicationMisc::ClipboardPaste(Clip);
        Clip.ReplaceInline(TEXT("\r\n"),TEXT("\n"));Clip.ReplaceInline(TEXT("\r"),TEXT("\n"));
        for(TCHAR Ch:Clip){
            if(Idea.Len()>=FFeatureFields::Limit){Note=TEXT("Paste stopped at the character limit.");break;}
            IdeaChar(Ch);
        }
        IdeaHigh=0;
    }else if(Mod&&Tap(EKeys::C))FPlatformApplicationMisc::ClipboardCopy(*Idea);
    else if(Tap(EKeys::Left))IdeaCursor=Mod?0:FFeatureFields::Previous(*Idea,IdeaCursor);
    else if(Tap(EKeys::Right))IdeaCursor=Mod?Idea.Len():FFeatureFields::Next(*Idea,IdeaCursor,Idea.Len());
    else if(Tap(EKeys::Delete)&&IdeaCursor<Idea.Len()){
        Idea.RemoveAt(IdeaCursor,FFeatureFields::Next(*Idea,IdeaCursor,Idea.Len())-IdeaCursor);
    }else if(Tap(EKeys::Enter)&&(Down(EKeys::LeftShift)||Down(EKeys::RightShift)))IdeaChar('\n');
    else return false;
    return true;
}
