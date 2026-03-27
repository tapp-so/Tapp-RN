require "json"

# Define the minimum iOS version supported
min_ios_version_supported = "13.0"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))
folly_compiler_flags = '-DFOLLY_NO_CONFIG -DFOLLY_MOBILE=1 -DFOLLY_USE_LIBCPP=1 -Wno-comma -Wno-shorten-64-to-32'

Pod::Spec.new do |s|
  s.name         = "ComTappSoSdk"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => min_ios_version_supported }
  s.source       = { :git => "https://www.tapp.so/.git", :tag => "#{s.version}" }

  # Keep architecture behavior explicit:
  # - New Arch: generated specs are compiled by ReactCodegen, so exclude local generated files.
  # - Legacy: generated files are not used.
  if ENV['RCT_NEW_ARCH_ENABLED'] == '1'
    s.source_files = "ios/**/*.{h,m,mm,cpp}"
    s.exclude_files = "ios/generated/**/*"
  else
    s.source_files = Dir.glob("ios/**/*.{h,m,mm,cpp}").reject { |path| path.include?("generated") }
  end

  # Use install_modules_dependencies helper if available (RN >= 0.71.0).
  if respond_to?(:install_modules_dependencies, true)
    install_modules_dependencies(s)
  else
    s.dependency "React-Core"

    # If the new architecture is enabled, add extra dependencies and flags.
    if ENV['RCT_NEW_ARCH_ENABLED'] == '1'
      s.compiler_flags = "#{folly_compiler_flags} -DRCT_NEW_ARCH_ENABLED=1"
      s.pod_target_xcconfig = {
          "HEADER_SEARCH_PATHS"      => "\"$(PODS_ROOT)/boost\"",
          "OTHER_CPLUSPLUSFLAGS"     => "-DFOLLY_NO_CONFIG -DFOLLY_MOBILE=1 -DFOLLY_USE_LIBCPP=1",
          "CLANG_CXX_LANGUAGE_STANDARD" => "c++17"
      }
      s.dependency "React-Codegen"
      s.dependency "RCT-Folly"
      s.dependency "RCTRequired"
      s.dependency "RCTTypeSafety"
      s.dependency "ReactCommon/turbomodule/core"
    end
  end
  # TODO: pin Tapp version when it is updated
  s.dependency "Tapp"
  # s.dependency "Tapp", "1.1.13"
  s.dependency "Tapp-Networking"
end
