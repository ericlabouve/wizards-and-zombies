using UnrealBuildTool;

public class Nightward : ModuleRules
{
    public Nightward(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        if (Target.bBuildEditor)
        {
            PrivateDependencyModuleNames.AddRange(new[] {"ImageCore", "AssetRegistry", "UnrealEd", "MaterialEditor"});
        }
        PublicDependencyModuleNames.AddRange(new[] {
            "Core", "CoreUObject", "Engine", "InputCore", "ProceduralMeshComponent", "RenderCore"
        });
    }
}
