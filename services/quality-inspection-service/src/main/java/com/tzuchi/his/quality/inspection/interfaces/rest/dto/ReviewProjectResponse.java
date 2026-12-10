package com.tzuchi.his.quality.inspection.interfaces.rest.dto;

import java.math.BigDecimal;
import java.util.List;

public class ReviewProjectResponse {

    private String projectId;
    private String hospitalId;
    private String name;
    private String description;
    private List<String> medicalRecordTypes;
    private String status;
    private String scoreSheetVersionId;
    private int currentVersionNumber;
    private boolean currentVersionPublished;
    private Integer qualityThreshold;
    private BigDecimal initialReviewWeight;
    private BigDecimal rereviewWeight;

    public ReviewProjectResponse() {}

    public ReviewProjectResponse(String projectId, String hospitalId, String name,
                                  String description, List<String> medicalRecordTypes, String status,
                                  String scoreSheetVersionId,
                                  int currentVersionNumber,
                                  boolean currentVersionPublished,
                                  Integer qualityThreshold,
                                  BigDecimal initialReviewWeight,
                                  BigDecimal rereviewWeight) {
        this.projectId = projectId;
        this.hospitalId = hospitalId;
        this.name = name;
        this.description = description;
        this.medicalRecordTypes = medicalRecordTypes;
        this.status = status;
        this.scoreSheetVersionId = scoreSheetVersionId;
        this.currentVersionNumber = currentVersionNumber;
        this.currentVersionPublished = currentVersionPublished;
        this.qualityThreshold = qualityThreshold;
        this.initialReviewWeight = initialReviewWeight;
        this.rereviewWeight = rereviewWeight;
    }

    public String getProjectId() { return projectId; }
    public void setProjectId(String projectId) { this.projectId = projectId; }

    public String getHospitalId() { return hospitalId; }
    public void setHospitalId(String hospitalId) { this.hospitalId = hospitalId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public List<String> getMedicalRecordTypes() { return medicalRecordTypes; }
    public void setMedicalRecordTypes(List<String> medicalRecordTypes) { this.medicalRecordTypes = medicalRecordTypes; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getScoreSheetVersionId() { return scoreSheetVersionId; }
    public void setScoreSheetVersionId(String scoreSheetVersionId) { this.scoreSheetVersionId = scoreSheetVersionId; }

    public int getCurrentVersionNumber() { return currentVersionNumber; }
    public void setCurrentVersionNumber(int currentVersionNumber) { this.currentVersionNumber = currentVersionNumber; }

    public boolean isCurrentVersionPublished() { return currentVersionPublished; }
    public void setCurrentVersionPublished(boolean currentVersionPublished) { this.currentVersionPublished = currentVersionPublished; }

    public Integer getQualityThreshold() { return qualityThreshold; }
    public void setQualityThreshold(Integer qualityThreshold) { this.qualityThreshold = qualityThreshold; }

    public BigDecimal getInitialReviewWeight() { return initialReviewWeight; }
    public void setInitialReviewWeight(BigDecimal initialReviewWeight) { this.initialReviewWeight = initialReviewWeight; }

    public BigDecimal getRereviewWeight() { return rereviewWeight; }
    public void setRereviewWeight(BigDecimal rereviewWeight) { this.rereviewWeight = rereviewWeight; }
}
