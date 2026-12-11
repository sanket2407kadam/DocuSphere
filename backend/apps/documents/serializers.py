from pathlib import PurePath

from rest_framework import serializers

from .models import Document


MAX_DOCUMENT_SIZE = 25 * 1024 * 1024
ALLOWED_DOCUMENT_EXTENSIONS = {
    '.csv', '.doc', '.docx', '.jpeg', '.jpg', '.pdf', '.png',
    '.ppt', '.pptx', '.txt', '.xls', '.xlsx',
}


class DocumentSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.SerializerMethodField()
    file_extension = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = [
            'id', 'title', 'description', 'original_filename', 'file_size',
            'file_extension', 'uploaded_by', 'uploaded_by_name', 'created_at',
        ]
        read_only_fields = fields

    def get_uploaded_by_name(self, document):
        return document.uploaded_by.get_full_name() or document.uploaded_by.username

    def get_file_extension(self, document):
        return PurePath(document.original_filename).suffix.lower().lstrip('.')


class DocumentMetadataSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = ['title', 'description']


class DocumentUploadSerializer(serializers.ModelSerializer):
    file = serializers.FileField(write_only=True)
    original_filename = serializers.CharField(read_only=True)
    file_size = serializers.IntegerField(read_only=True)
    file_extension = serializers.SerializerMethodField()
    uploaded_by = serializers.UUIDField(read_only=True)
    uploaded_by_name = serializers.SerializerMethodField()
    created_at = serializers.DateTimeField(read_only=True)

    class Meta:
        model = Document
        fields = [
            'id', 'title', 'description', 'file', 'original_filename',
            'file_size', 'file_extension', 'uploaded_by', 'uploaded_by_name',
            'created_at',
        ]
        read_only_fields = [
            'id', 'original_filename', 'file_size', 'file_extension',
            'uploaded_by', 'uploaded_by_name', 'created_at',
        ]

    def get_file_extension(self, document):
        return PurePath(document.original_filename).suffix.lower().lstrip('.')

    def get_uploaded_by_name(self, document):
        return document.uploaded_by.get_full_name() or document.uploaded_by.username

    def validate_file(self, uploaded_file):
        extension = PurePath(uploaded_file.name).suffix.lower()
        if extension not in ALLOWED_DOCUMENT_EXTENSIONS:
            raise serializers.ValidationError(
                'Upload a PDF, Office document, CSV, text file, or image.',
            )
        if uploaded_file.size > MAX_DOCUMENT_SIZE:
            raise serializers.ValidationError('The maximum file size is 25 MB.')
        return uploaded_file

    def create(self, validated_data):
        request = self.context['request']
        organization = request.user.organization
        if not organization:
            raise serializers.ValidationError({
                'organization': 'Your account must belong to an organization to upload documents.',
            })

        uploaded_file = validated_data['file']
        return Document.objects.create(
            **validated_data,
            organization=organization,
            uploaded_by=request.user,
            original_filename=uploaded_file.name,
            file_size=uploaded_file.size,
        )
