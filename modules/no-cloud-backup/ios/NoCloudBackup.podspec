Pod::Spec.new do |s|
  s.name           = 'NoCloudBackup'
  s.version        = '1.0.0'
  s.summary        = 'Kayıtları iCloud yedeğinin dışında tutar.'
  s.license        = 'Proprietary'
  s.author         = 'UniMan'
  s.homepage       = 'https://github.com/KeremAKDOGAN81/uniman-app'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
