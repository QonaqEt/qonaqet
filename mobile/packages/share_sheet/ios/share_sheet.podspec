Pod::Spec.new do |s|
  s.name             = 'share_sheet'
  s.version          = '1.0.0'
  s.summary          = 'QONAQET: sistem paylaşım pəncərəsi — öz plugin-imiz.'
  s.description      = 'UIActivityViewController ilə mətn + link paylaşımı.'
  s.homepage         = 'https://qonaqet.az'
  s.license          = { :type => 'Proprietary', :text => 'QONAQET' }
  s.author           = { 'QONAQET' => 'dev@qonaqet.az' }
  s.source           = { :path => '.' }
  s.source_files     = 'share_sheet/Sources/share_sheet/**/*.swift'
  s.resource_bundles = { 'share_sheet_privacy' => ['share_sheet/Sources/share_sheet/PrivacyInfo.xcprivacy'] }
  s.dependency 'Flutter'
  s.platform = :ios, '15.0'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'EXCLUDED_ARCHS[sdk=iphonesimulator*]' => 'i386' }
  s.swift_version = '5.0'
end
